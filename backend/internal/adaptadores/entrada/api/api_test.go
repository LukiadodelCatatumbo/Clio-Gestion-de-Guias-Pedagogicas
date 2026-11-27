package api

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
	"time"

	"sena-pedagogica/backend/internal/adaptadores/salida/almacenjson"
	"sena-pedagogica/backend/internal/adaptadores/salida/bcryptseguro"
	"sena-pedagogica/backend/internal/adaptadores/salida/cripto"
	"sena-pedagogica/backend/internal/adaptadores/salida/memoria"
	"sena-pedagogica/backend/internal/aplicacion"
	"sena-pedagogica/backend/internal/dominio"
)

// --- Flujo y edición de guías ---

// El valor de "inhabilitada" enviado por el cliente en un PUT se ignora:
// ese privilegio es exclusivo del superadmin.
func TestPUTNoPermiteInhabilitar(t *testing.T) {
	srv := nuevoServidor(t)
	defer srv.Close()
	token := login(t, srv, "jpalacios") // dueño de pg-3

	codigo := peticion(t, srv, "PUT", "/api/paginas/pg-3", token, dominio.Guia{
		Titulo:       "Redes y Conectividad",
		Programa:     "Técnico en Sistemas",
		Estado:       dominio.EstadoRevision,
		Autor:        "jpalacios",
		Inhabilitada: true, // intento de bypass
	})
	if codigo != http.StatusOK {
		t.Fatalf("el PUT debería funcionar, got %d", codigo)
	}
	if paginaInhabilitada(t, srv, "pg-3") {
		t.Fatal("el instructor logró inhabilitar la guía vía PUT")
	}
}

// Un instructor no puede reasignar su guía a otro responsable.
func TestPUTNoPermiteCambiarAutor(t *testing.T) {
	srv := nuevoServidor(t)
	defer srv.Close()
	token := login(t, srv, "jpalacios")

	codigo := peticion(t, srv, "PUT", "/api/paginas/pg-3", token, dominio.Guia{
		Titulo:   "Redes y Conectividad",
		Programa: "Técnico en Sistemas",
		Estado:   dominio.EstadoRevision,
		Autor:    "cmendoza", // intento de reasignación
	})
	if codigo != http.StatusForbidden {
		t.Fatalf("esperaba 403 al cambiar el autor, got %d", codigo)
	}
}

// El flujo del instructor termina en revisión: no puede modificar una guía
// publicada ni publicar una que no esté aprobada por la coordinación.
func TestInstructorNoPublicaNiEditaPublicada(t *testing.T) {
	srv := nuevoServidor(t)
	defer srv.Close()
	token := login(t, srv, "jpalacios")

	if c := peticion(t, srv, "PUT", "/api/paginas/pg-3", token, dominio.Guia{
		Titulo: "Redes y Conectividad", Programa: "Técnico en Sistemas",
		Estado: dominio.EstadoPublicada, Autor: "jpalacios",
	}); c != http.StatusForbidden {
		t.Fatalf("instructor publicó: esperaba 403, got %d", c)
	}

	// pg-1 es publicada y de cmendoza: ni él mismo puede editarla.
	tokenCarlos := login(t, srv, "cmendoza")
	if c := peticion(t, srv, "PUT", "/api/paginas/pg-1", tokenCarlos, dominio.Guia{
		Titulo: "Fundamentos de Programación", Programa: "Análisis y Desarrollo de Software (ADSO)",
		Estado: dominio.EstadoBorrador, Autor: "cmendoza", // intento de despublicar
	}); c != http.StatusForbidden {
		t.Fatalf("instructor despublicó: esperaba 403, got %d", c)
	}

	// Publicar requiere aprobación previa de la coordinación (pg-3 está en revisión).
	if c := peticion(t, srv, "POST", "/api/paginas/pg-3/publicar", token, nil); c != http.StatusForbidden {
		t.Fatalf("instructor publicó sin aprobación: esperaba 403, got %d", c)
	}
}

// Flujo completo: la coordinación aprueba una guía en revisión (→ aprobada),
// el instructor — único autorizado — la publica (→ publicada); si hay
// correcciones, la coordinación la devuelve a borrador con un comentario
// obligatorio, que se limpia al reenviarla a revisión.
func TestFlujoAprobacionPublicacionYDevolucion(t *testing.T) {
	srv := nuevoServidor(t)
	defer srv.Close()
	tokenCoord := login(t, srv, "coordinador")
	tokenCarlos := login(t, srv, "cmendoza")

	// El instructor crea su guía y la envía a revisión (cuerpo crudo con momentos).
	resp, err := httpPostJSON(t, srv, "/api/paginas", tokenCarlos,
		`{"titulo":"Diseño y Construcción de Bases de Datos","programa":"Análisis y Desarrollo de Software (ADSO)","estado":"revision","autor":"cmendoza","momentos":[{"nombre":"Reflexión inicial","contenido":"Lluvia de ideas sobre bases de datos."}]}`)
	if err != nil || resp != http.StatusCreated {
		t.Fatalf("crear guía: esperaba 201, got %d (%v)", resp, err)
	}

	// La coordinación la aprueba: revisión → aprobada.
	aprobada := obtenerJSON(t, srv, "/api/paginas", "")
	var id string
	for _, item := range aprobada["paginas"].([]any) {
		g := item.(map[string]any)
		if g["estado"] == "revision" && g["titulo"] == "Diseño y Construcción de Bases de Datos" {
			id = g["id"].(string)
		}
	}
	if id == "" {
		t.Fatal("la guía enviada a revisión no apareció en el listado")
	}
	if c := peticion(t, srv, "POST", "/api/paginas/"+id+"/aprobar", tokenCoord, nil); c != http.StatusOK {
		t.Fatalf("aprobar: esperaba 200, got %d", c)
	}
	if e := estadoDe(t, srv, id); e != dominio.EstadoAprobada {
		t.Fatalf("estado tras aprobar: esperaba aprobada, got %s", e)
	}

	// Publicar es exclusivo del instructor y solo desde aprobada.
	if c := peticion(t, srv, "POST", "/api/paginas/"+id+"/publicar", tokenCarlos, nil); c != http.StatusOK {
		t.Fatalf("publicar por el instructor: esperaba 200, got %d", c)
	}
	if e := estadoDe(t, srv, id); e != dominio.EstadoPublicada {
		t.Fatalf("estado tras publicar: esperaba publicada, got %s", e)
	}

	// La coordinación devuelve la guía publicada para correcciones: debe
	// llevar comentario, que queda guardado en la guía.
	if c := peticion(t, srv, "POST", "/api/paginas/"+id+"/devolver", tokenCoord,
		map[string]string{"comentario": "Falta la evidencia de aprendizaje del momento 3"}); c != http.StatusOK {
		t.Fatalf("devolver publicada: esperaba 200, got %d", c)
	}
	if e := estadoDe(t, srv, id); e != dominio.EstadoBorrador {
		t.Fatalf("estado tras devolver: esperaba borrador, got %s", e)
	}

	// El instructor la corrige y reenvía a revisión: el comentario se limpia.
	if c := peticion(t, srv, "PUT", "/api/paginas/"+id, tokenCarlos, dominio.Guia{
		Titulo: "Diseño y Construcción de Bases de Datos", Programa: "Análisis y Desarrollo de Software (ADSO)",
		Estado: dominio.EstadoRevision, Autor: "cmendoza",
		Momentos: []dominio.Momento{{Nombre: "Reflexión inicial", Contenido: "corregido"}},
	}); c != http.StatusOK {
		t.Fatalf("reenviar a revisión: esperaba 200, got %d", c)
	}
	detalle := obtenerJSON(t, srv, "/api/paginas/"+id, "")
	if detalle["comentario"] != "" {
		t.Fatalf("el comentario debía limpiarse al reenviar a revisión, got %v", detalle["comentario"])
	}
}

// --- Autenticación y permisos ---

// La matriz de permisos define en un solo lugar qué puede hacer cada rol.
func TestMatrizPermisos(t *testing.T) {
	srv := nuevoServidor(t)
	defer srv.Close()

	tokSuper := login(t, srv, "superadmin")
	tokCoord := login(t, srv, "coordinador")
	tokInst := login(t, srv, "jpalacios")

	paginaNueva := dominio.Guia{
		Titulo: "Fundamentos de Programación", Programa: "Análisis y Desarrollo de Software (ADSO)",
		Estado: dominio.EstadoBorrador, Autor: "cmendoza",
	}
	edicionPg3 := dominio.Guia{
		Titulo: "Redes y Conectividad", Programa: "Técnico en Sistemas",
		Estado: dominio.EstadoRevision, Autor: "jpalacios",
	}

	casos := []struct {
		nombre string
		token  string
		metodo string
		ruta   string
		cuerpo any
		espera int
	}{
		{"coordinador no crea", tokCoord, "POST", "/api/paginas", paginaNueva, 403},
		{"coordinador no edita", tokCoord, "PUT", "/api/paginas/pg-3", edicionPg3, 403},
		{"coordinador no elimina", tokCoord, "DELETE", "/api/paginas/pg-4", nil, 403},
		{"superadmin no crea", tokSuper, "POST", "/api/paginas", paginaNueva, 403},
		{"superadmin no edita", tokSuper, "PUT", "/api/paginas/pg-3", edicionPg3, 403},
		{"superadmin elimina", tokSuper, "DELETE", "/api/paginas/pg-4", nil, 204},
		{"superadmin inhabilita", tokSuper, "POST", "/api/paginas/pg-2/inhabilitar", map[string]bool{"inhabilitada": false}, 200},
		{"instructor no elimina", tokInst, "DELETE", "/api/paginas/pg-3", nil, 403},
		{"instructor no inhabilita", tokInst, "POST", "/api/paginas/pg-3/inhabilitar", map[string]bool{"inhabilitada": true}, 403},
		{"instructor no aprueba", tokInst, "POST", "/api/paginas/pg-3/aprobar", nil, 403},
		{"anónimo no crea", "", "POST", "/api/paginas", paginaNueva, 401},
	}
	for _, c := range casos {
		t.Run(c.nombre, func(t *testing.T) {
			if got := peticion(t, srv, c.metodo, c.ruta, c.token, c.cuerpo); got != c.espera {
				t.Fatalf("%s %s: esperaba %d, got %d", c.metodo, c.ruta, c.espera, got)
			}
		})
	}
}

// El login y /api/me exponen la fila de la matriz de permisos del usuario
// para que el frontend gobierne sus botones con las reglas del servidor.
func TestLoginYMeDevuelvenPermisos(t *testing.T) {
	srv := nuevoServidor(t)
	defer srv.Close()

	cuerpo, _ := json.Marshal(map[string]string{"usuario": "coordinador", "clave": almacenjson.ClaveDemo})
	resp, err := http.Post(srv.URL+"/api/login", "application/json", bytes.NewReader(cuerpo))
	if err != nil {
		t.Fatalf("login: %v", err)
	}
	defer resp.Body.Close()
	var out map[string]any
	if err := json.NewDecoder(resp.Body).Decode(&out); err != nil {
		t.Fatalf("decode login: %v", err)
	}
	permisos := out["permisos"].(map[string]any)
	// La coordinación solo aprueba (o devuelve) y consulta la auditoría:
	// no crea, edita, elimina ni publica.
	if permisos["aprobar"] != true || permisos["auditoria"] != true ||
		permisos["crear"] == true || permisos["editar"] == true ||
		permisos["eliminar"] == true || permisos["publicar"] == true {
		t.Fatalf("permisos del coordinador incorrectos: %v", permisos)
	}

	me := obtenerJSON(t, srv, "/api/me", out["token"].(string))
	if me["rol"] != "coordinador" || me["permisos"] == nil {
		t.Fatalf("/api/me debe incluir rol y permisos: %v", me)
	}
}

// GET /api/paginas devuelve un envelope paginado.
func TestPaginacion(t *testing.T) {
	srv := nuevoServidor(t)
	defer srv.Close()
	token := login(t, srv, "cmendoza")

	// El seed trae 4 guías; crear 8 más con temas válidos del catálogo ADSO.
	temas := []string{
		"Programación Orientada a Objetos",
		"Estructuras de Datos y Algoritmos",
		"Desarrollo de Software en Ambientes Web",
		"Metodologías de Desarrollo de Software",
		"Pruebas y Calidad de Software",
		"Seguridad Informática",
		"Gestión de Proyectos de Software",
		"Despliegue y Operación de Aplicaciones (DevOps)",
	}
	for _, tema := range temas {
		if c := peticion(t, srv, "POST", "/api/paginas", token, dominio.Guia{
			Titulo: tema, Programa: "Análisis y Desarrollo de Software (ADSO)",
			Estado: dominio.EstadoBorrador, Autor: "cmendoza",
		}); c != http.StatusCreated {
			t.Fatalf("crear %q: esperaba 201, got %d", tema, c)
		}
	}

	lista := obtenerJSON(t, srv, "/api/paginas", "")
	if int(lista["total"].(float64)) != 12 {
		t.Fatalf("total esperaba 12, got %v", lista["total"])
	}
	if int(lista["page"].(float64)) != 1 || int(lista["limit"].(float64)) != 12 {
		t.Fatalf("defaults de paginación incorrectos: %v", lista)
	}
	if int(lista["totalPaginas"].(float64)) != 1 {
		t.Fatalf("totalPaginas esperaba 1, got %v", lista["totalPaginas"])
	}
	if n := len(lista["paginas"].([]any)); n != 12 {
		t.Fatalf("items en página única esperaba 12, got %d", n)
	}

	p2 := obtenerJSON(t, srv, "/api/paginas?page=2&limit=5", "")
	if int(p2["page"].(float64)) != 2 || int(p2["limit"].(float64)) != 5 || int(p2["totalPaginas"].(float64)) != 3 {
		t.Fatalf("página 2 con limit 5 incorrecta: %v", p2)
	}
	if n := len(p2["paginas"].([]any)); n != 5 {
		t.Fatalf("items en página 2 esperaba 5, got %d", n)
	}
	p3 := obtenerJSON(t, srv, "/api/paginas?page=3&limit=5", "")
	if n := len(p3["paginas"].([]any)); n != 2 {
		t.Fatalf("items en página 3 esperaba 2 (12 total), got %d", n)
	}
	p9 := obtenerJSON(t, srv, "/api/paginas?page=9&limit=5", "")
	if n := len(p9["paginas"].([]any)); n != 0 {
		t.Fatalf("página fuera de rango esperaba 0 items, got %d", n)
	}
	// Un page absurdo (el máximo entero) no desborda la aritmética:
	// regresión del pánico de índice detectado en la auditoría.
	pMax := obtenerJSON(t, srv, "/api/paginas?page=9223372036854775807", "")
	if n := len(pMax["paginas"].([]any)); n != 0 || int(pMax["total"].(float64)) != 12 {
		t.Fatalf("página absurda esperaba 0 items y total=12, got %d y %v", n, pMax["total"])
	}

	// Los filtros se combinan con la paginación.
	borradores := obtenerJSON(t, srv, "/api/paginas?estado=borrador&limit=3", "")
	if int(borradores["total"].(float64)) != 9 {
		t.Fatalf("total borradores esperaba 9 (1 del seed + 8), got %v", borradores["total"])
	}
	if int(borradores["totalPaginas"].(float64)) != 3 {
		t.Fatalf("totalPaginas borradores esperaba 3, got %v", borradores["totalPaginas"])
	}

	// limit se acota a 100.
	acotado := obtenerJSON(t, srv, "/api/paginas?limit=500", "")
	if int(acotado["limit"].(float64)) != 100 {
		t.Fatalf("limit debería acotarse a 100, got %v", acotado["limit"])
	}
}

// GET /api/config entrega a una sola fuente de verdad los estados, roles,
// momentos y cuentas demo que el frontend consume (ya no los replica).
// --- Configuración, catálogos y paginación ---

func TestConfigEndpoint(t *testing.T) {
	srv := nuevoServidor(t)
	defer srv.Close()

	cfg := obtenerJSON(t, srv, "/api/config", "")

	estados := cfg["estados"].(map[string]any)
	if len(estados) != 4 {
		t.Fatalf("esperaba 4 estados, got %d", len(estados))
	}
	publicada := estados["publicada"].(map[string]any)
	if publicada["label"] != "Publicada" || publicada["color"] != "#39a900" {
		t.Fatalf("definición de publicada incorrecta: %v", publicada)
	}
	aprobada := estados["aprobada"].(map[string]any)
	if aprobada["label"] != "Aprobada" {
		t.Fatalf("definición de aprobada incorrecta: %v", aprobada)
	}

	roles := cfg["roles"].(map[string]any)
	if len(roles) != 3 || roles["coordinador"] != "Coordinación Académica" {
		t.Fatalf("etiquetas de rol incorrectas: %v", roles)
	}

	// Los momentos pedagógicos base del formato GFPI-F-135 (el asistente del
	// frontend los consume; el instructor puede agregar más).
	momentos := cfg["momentos"].([]any)
	if len(momentos) != 4 {
		t.Fatalf("esperaba 4 momentos base, got %d", len(momentos))
	}
	primeroMomento := momentos[0].(map[string]any)
	if primeroMomento["nombre"] != "Reflexión inicial" {
		t.Fatalf("primer momento base incorrecto: %v", primeroMomento)
	}

	// La configuración expone la clave compartida de las cuentas demo.
	demo := cfg["demo"].(map[string]any)
	if demo["clave"] != almacenjson.ClaveDemo {
		t.Fatalf("clave demo incorrecta: %v", demo["clave"])
	}

	// Las acciones del registro de auditoría (etiqueta y color) alimentan
	// el panel del frontend, igual que los estados del flujo. Las de sesión
	// van en un catálogo aparte (solo las consulta el superadministrador).
	acciones := cfg["accionesAuditoria"].(map[string]any)
	if len(acciones) != 8 {
		t.Fatalf("esperaba 8 acciones de auditoría sobre guías, got %d", len(acciones))
	}
	crear := acciones["crear"].(map[string]any)
	if crear["label"] != "Creó una guía" || crear["color"] == "" {
		t.Fatalf("definición de la acción crear incorrecta: %v", crear)
	}
	sesiones := cfg["accionesSesion"].(map[string]any)
	if len(sesiones) != 3 || sesiones["login"] == nil {
		t.Fatalf("esperaba 3 acciones de sesión con login, got %v", sesiones)
	}
	cuentas := demo["cuentas"].([]any)
	if len(cuentas) != 10 {
		t.Fatalf("esperaba 10 cuentas demo, got %d", len(cuentas))
	}

	// El catálogo de instructores se deriva de las cuentas con rol instructor,
	// con la identidad {usuario, nombre} que el frontend usa en el select.
	instructores := obtenerJSON(t, srv, "/api/instructores", "")
	nombres := instructores["instructores"].([]any)
	if len(nombres) != 8 {
		t.Fatalf("esperaba 8 instructores derivados de las cuentas, got %d", len(nombres))
	}
	primero := nombres[0].(map[string]any)
	if primero["usuario"] == "" || primero["nombre"] == "" {
		t.Fatalf("el catálogo debe traer {usuario, nombre}: %v", primero)
	}
}

func TestConfigEndpointNoExponeDemoFueraDeDemo(t *testing.T) {
	srv := nuevoServidorGenericoConDemo(t, memoria.NewSesiones(), false, false)
	defer srv.Close()

	cfg := obtenerJSON(t, srv, "/api/config", "")
	demo := cfg["demo"].(map[string]any)
	if demo["clave"] != "" {
		t.Fatalf("la clave demo no debe exponerse fuera del modo demo: %v", demo["clave"])
	}
	cuentas := demo["cuentas"].([]any)
	if len(cuentas) != 0 {
		t.Fatalf("las cuentas demo no deben exponerse fuera del modo demo: %v", cuentas)
	}
}

// --- Seguridad de transporte y sesiones ---

func TestEncabezadosSeguridad(t *testing.T) {
	srv := nuevoServidor(t)
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/api/health")
	if err != nil {
		t.Fatalf("health: %v", err)
	}
	defer resp.Body.Close()

	checks := map[string]string{
		"Content-Security-Policy": "default-src 'self'",
		"X-Content-Type-Options":  "nosniff",
		"X-Frame-Options":         "DENY",
		"Referrer-Policy":         "strict-origin-when-cross-origin",
		"Permissions-Policy":      "camera=(), microphone=(), geolocation=()",
	}
	for header, esperado := range checks {
		if valor := resp.Header.Get(header); valor == "" || (header == "Content-Security-Policy" && !strings.HasPrefix(valor, esperado)) || (header != "Content-Security-Policy" && valor != esperado) {
			t.Fatalf("encabezado %s inesperado: %q", header, valor)
		}
	}
}

// El limitador de login bloquea la cuenta tras 5 fallos (aunque la clave
// siguiente sea correcta) y la IP tras 10 intentos por minuto.
func TestRateLimitLogin(t *testing.T) {
	srv := nuevoServidor(t)
	defer srv.Close()

	for i := 0; i < 5; i++ {
		if c := loginClave(t, srv, "coordinador", "clave-mala"); c != http.StatusUnauthorized {
			t.Fatalf("intento fallido %d: esperaba 401, got %d", i+1, c)
		}
	}
	if c := loginClave(t, srv, "coordinador", almacenjson.ClaveDemo); c != http.StatusTooManyRequests {
		t.Fatalf("cuenta bloqueada: esperaba 429, got %d", c)
	}

	// Límite por IP: en un servidor limpio, 10 logins válidos agotan la
	// ventana y el intento 11 recibe 429 aunque sea correcto.
	srv2 := nuevoServidor(t)
	defer srv2.Close()
	for i := 0; i < 10; i++ {
		if c := loginClave(t, srv2, "coordinador", almacenjson.ClaveDemo); c != http.StatusOK {
			t.Fatalf("login válido %d: esperaba 200, got %d", i+1, c)
		}
	}
	if c := loginClave(t, srv2, "coordinador", almacenjson.ClaveDemo); c != http.StatusTooManyRequests {
		t.Fatalf("límite por IP: esperaba 429, got %d", c)
	}
}

// Las sesiones expiran: tras el TTL, /api/me responde 401.
func TestSesionExpira(t *testing.T) {
	srv := nuevoServidorConSesiones(t, memoria.NewSesionesConTTL(50*time.Millisecond))
	defer srv.Close()

	token := login(t, srv, "cmendoza")
	if c := peticion(t, srv, "GET", "/api/me", token, nil); c != http.StatusOK {
		t.Fatalf("/api/me con sesión vigente: esperaba 200, got %d", c)
	}
	time.Sleep(80 * time.Millisecond)
	if c := peticion(t, srv, "GET", "/api/me", token, nil); c != http.StatusUnauthorized {
		t.Fatalf("/api/me con sesión expirada: esperaba 401, got %d", c)
	}
}

// La auditoría registra las acciones y solo la coordinación o el superadmin
// pueden consultarla.
// --- Auditoría e identidad de autores ---

func TestAuditoria(t *testing.T) {
	srv := nuevoServidor(t)
	defer srv.Close()
	tokenCoord := login(t, srv, "coordinador")
	tokenInst := login(t, srv, "cmendoza")

	// El instructor no puede consultar la auditoría.
	if c := peticion(t, srv, "GET", "/api/auditoria", tokenInst, nil); c != http.StatusForbidden {
		t.Fatalf("instructor consultando auditoría: esperaba 403, got %d", c)
	}

	// El instructor crea una guía: deben quedar login y crear registrados.
	paginaNueva := dominio.Guia{
		Titulo: "Fundamentos de Programación", Programa: "Análisis y Desarrollo de Software (ADSO)",
		Estado: dominio.EstadoBorrador, Autor: "cmendoza",
	}
	if c := peticion(t, srv, "POST", "/api/paginas", tokenInst, paginaNueva); c != http.StatusCreated {
		t.Fatalf("crear: esperaba 201, got %d", c)
	}

	// El coordinador sigue el flujo de las guías: ve el crear con su detalle
	// y no ve los eventos de sesión (login/logout son del superadministrador).
	lista := obtenerJSON(t, srv, "/api/auditoria?limit=10", tokenCoord)
	registros := lista["registros"].([]any)
	hayCrear := false
	for _, r := range registros {
		reg := r.(map[string]any)
		if dominio.EsAccionDeSesion(reg["accion"].(string)) {
			t.Fatalf("la coordinación no debe ver eventos de sesión: %v", reg)
		}
		if reg["accion"] == "crear" && reg["usuario"] == "cmendoza" &&
			reg["detalle"] == "Fundamentos de Programación" {
			hayCrear = true
		}
	}
	if !hayCrear {
		t.Fatalf("la coordinación debería ver el crear con su detalle: %v", registros)
	}
}

// La consulta de auditoría se pagina como la lista de guías (envelope con
// total/page/limit/totalPaginas) y acepta filtros por usuario y acción,
// insensibles a mayúsculas y combinables. Se consulta como superadmin:
// es el rol que ve también los eventos de sesión.
func TestAuditoriaFiltrosYPaginacion(t *testing.T) {
	srv := nuevoServidor(t)
	defer srv.Close()
	tokenSuper := login(t, srv, "superadmin")  // evento 1 (consulta la auditoría completa)
	login(t, srv, "coordinador")               // evento 2 (el token de coordinación no se usa aquí)
	tokenCmendoza := login(t, srv, "cmendoza") // evento 3
	if c := peticion(t, srv, "POST", "/api/paginas", tokenCmendoza, dominio.Guia{
		Titulo: "Fundamentos de Programación", Programa: "Análisis y Desarrollo de Software (ADSO)",
		Estado: dominio.EstadoBorrador, Autor: "cmendoza",
	}); c != http.StatusCreated {
		t.Fatalf("crear cmendoza: esperaba 201, got %d", c)
	} // evento 4
	tokenJpalacios := login(t, srv, "jpalacios") // evento 5
	if c := peticion(t, srv, "POST", "/api/paginas", tokenJpalacios, dominio.Guia{
		Titulo: "Programación Orientada a Objetos", Programa: "Análisis y Desarrollo de Software (ADSO)",
		Estado: dominio.EstadoBorrador, Autor: "jpalacios",
	}); c != http.StatusCreated {
		t.Fatalf("crear jpalacios: esperaba 201, got %d", c)
	} // evento 6

	// Envelope de paginación: la página 1 trae los 4 más recientes y el
	// total cuenta los 6 eventos aunque la página venga corta.
	p1 := obtenerJSON(t, srv, "/api/auditoria?limit=4", tokenSuper)
	if int(p1["total"].(float64)) != 6 || int(p1["page"].(float64)) != 1 ||
		int(p1["limit"].(float64)) != 4 || int(p1["totalPaginas"].(float64)) != 2 {
		t.Fatalf("envelope de página 1 incorrecto: %v", p1)
	}
	registros := p1["registros"].([]any)
	if len(registros) != 4 {
		t.Fatalf("página 1 esperaba 4 registros, got %d", len(registros))
	}
	primero := registros[0].(map[string]any)
	if primero["accion"] != "crear" || primero["usuario"] != "jpalacios" ||
		primero["detalle"] != "Programación Orientada a Objetos" {
		t.Fatalf("el más reciente debería ser crear de jpalacios, got %v", primero)
	}

	// Última página corta (2 registros) y una página fuera de rango vacía,
	// sin alterar el total.
	p2 := obtenerJSON(t, srv, "/api/auditoria?limit=4&page=2", tokenSuper)
	if n := len(p2["registros"].([]any)); n != 2 {
		t.Fatalf("página 2 esperaba 2 registros, got %d", n)
	}
	p3 := obtenerJSON(t, srv, "/api/auditoria?limit=4&page=3", tokenSuper)
	if n := len(p3["registros"].([]any)); n != 0 || int(p3["total"].(float64)) != 6 {
		t.Fatalf("página fuera de rango esperaba 0 registros y total=6, got %d y %v", n, p3["total"])
	}

	// Filtro por acción: solo los dos "crear" (uno por instructor).
	crear := obtenerJSON(t, srv, "/api/auditoria?accion=crear", tokenSuper)
	if int(crear["total"].(float64)) != 2 || int(crear["totalPaginas"].(float64)) != 1 {
		t.Fatalf("filtro accion=crear esperaba total=2 totalPaginas=1, got %v", crear)
	}
	// Filtro por usuario, insensible a mayúsculas (su login y su crear).
	mios := obtenerJSON(t, srv, "/api/auditoria?usuario=CMendoza", tokenSuper)
	if int(mios["total"].(float64)) != 2 {
		t.Fatalf("filtro usuario=CMendoza esperaba total=2, got %v", mios["total"])
	}
	// Combinado e insensible a mayúsculas en ambos campos.
	combinado := obtenerJSON(t, srv, "/api/auditoria?usuario=cmendoza&accion=CREAR", tokenSuper)
	if int(combinado["total"].(float64)) != 1 {
		t.Fatalf("filtro combinado esperaba total=1, got %v", combinado["total"])
	}
	reg := combinado["registros"].([]any)[0].(map[string]any)
	if reg["detalle"] != "Fundamentos de Programación" {
		t.Fatalf("detalle del combinado esperaba el título, got %v", reg["detalle"])
	}

	// Valores inválidos se clampean como en la lista de guías (page<1→1,
	// limit<1→50, limit>500→500) y ?limit= simple sigue funcionando igual.
	defaults := obtenerJSON(t, srv, "/api/auditoria?limit=0&page=0", tokenSuper)
	if int(defaults["limit"].(float64)) != 50 || int(defaults["page"].(float64)) != 1 ||
		int(defaults["totalPaginas"].(float64)) != 1 {
		t.Fatalf("clamp de valores inválidos incorrecto: %v", defaults)
	}
	acotado := obtenerJSON(t, srv, "/api/auditoria?limit=9999", tokenSuper)
	if int(acotado["limit"].(float64)) != 500 {
		t.Fatalf("limit debería acotarse a 500, got %v", acotado["limit"])
	}
	retro := obtenerJSON(t, srv, "/api/auditoria?limit=10", tokenSuper)
	if int(retro["limit"].(float64)) != 10 || int(retro["total"].(float64)) != 6 {
		t.Fatalf("retrocompatibilidad de ?limit=10 rota: %v", retro)
	}

	// Un page absurdo (el máximo entero) no desborda la aritmética:
	// regresión del pánico de índice detectado en la auditoría.
	absurdo := obtenerJSON(t, srv, "/api/auditoria?page=9223372036854775807", tokenSuper)
	if n := len(absurdo["registros"].([]any)); n != 0 || int(absurdo["total"].(float64)) != 6 {
		t.Fatalf("page absurda esperaba 0 registros y total=6, got %d y %v", n, absurdo["total"])
	}
}

// La coordinación consulta la auditoría para seguir el flujo de las guías:
// los eventos de sesión (login, login_fallido, logout) solo los ve el
// superadministrador, aunque intente filtrar por ellos.
func TestAuditoriaSesionesSoloParaSuperadmin(t *testing.T) {
	srv := nuevoServidor(t)
	defer srv.Close()
	tokenCoord := login(t, srv, "coordinador") // registra un evento de login
	tokenInst := login(t, srv, "cmendoza")     // y otro más
	if c := peticion(t, srv, "POST", "/api/paginas", tokenInst, dominio.Guia{
		Titulo: "Fundamentos de Programación", Programa: "Análisis y Desarrollo de Software (ADSO)",
		Estado: dominio.EstadoBorrador, Autor: "cmendoza",
	}); c != http.StatusCreated {
		t.Fatalf("crear: esperaba 201, got %d", c)
	}

	// La coordinación ve las acciones sobre guías y ningún evento de sesión.
	lista := obtenerJSON(t, srv, "/api/auditoria?limit=500", tokenCoord)
	registros := lista["registros"].([]any)
	if len(registros) == 0 {
		t.Fatal("la coordinación debería ver al menos la acción de crear")
	}
	for _, r := range registros {
		if accion := r.(map[string]any)["accion"].(string); dominio.EsAccionDeSesion(accion) {
			t.Fatalf("la coordinación no debe ver eventos de sesión, got %q", accion)
		}
	}
	// Ni siquiera con el filtro explícito de una acción de sesión.
	if n := len(obtenerJSON(t, srv, "/api/auditoria?accion=login", tokenCoord)["registros"].([]any)); n != 0 {
		t.Fatalf("coordinación con accion=login esperaba 0 registros, got %d", n)
	}

	// El superadministrador sí ve los eventos de sesión.
	tokenSuper := login(t, srv, "superadmin")
	completa := obtenerJSON(t, srv, "/api/auditoria?limit=500", tokenSuper)
	hayLogin := false
	for _, r := range completa["registros"].([]any) {
		if r.(map[string]any)["accion"] == dominio.AccionLogin {
			hayLogin = true
		}
	}
	if !hayLogin {
		t.Fatal("el superadministrador debería ver los eventos de sesión (login)")
	}
}

// El autor se guarda como usuario (identidad estable con la que se comparan
// las reglas) y la API expone además el nombre legible resuelto desde las
// cuentas (autorNombre).
func TestAutorPorUsuarioYNombreLegible(t *testing.T) {
	srv := nuevoServidor(t)
	defer srv.Close()
	tokenCarlos := login(t, srv, "cmendoza")

	if c := peticion(t, srv, "POST", "/api/paginas", tokenCarlos, dominio.Guia{
		Titulo: "Fundamentos de Programación", Programa: "Análisis y Desarrollo de Software (ADSO)",
		Estado: dominio.EstadoBorrador, Autor: "cmendoza",
	}); c != http.StatusCreated {
		t.Fatalf("crear: esperaba 201, got %d", c)
	}

	lista := obtenerJSON(t, srv, "/api/paginas", "")
	creada := lista["paginas"].([]any)[0].(map[string]any)
	if creada["autor"] != "cmendoza" {
		t.Fatalf("autor debe ser el usuario, got %v", creada["autor"])
	}
	if creada["autorNombre"] != "Instructor Carlos Mendoza" {
		t.Fatalf("autorNombre incorrecto: %v", creada["autorNombre"])
	}

	// El instructor no puede reasignar su página a otro responsable por usuario.
	id := creada["id"].(string)
	if c := peticion(t, srv, "PUT", "/api/paginas/"+id, tokenCarlos, dominio.Guia{
		Titulo: "Fundamentos de Programación", Programa: "Análisis y Desarrollo de Software (ADSO)",
		Estado: dominio.EstadoRevision, Autor: "arestrepo",
	}); c != http.StatusForbidden {
		t.Fatalf("reasignar autor: esperaba 403, got %d", c)
	}
}

// Etiquetas nunca sale como null: el campo se normaliza al leer el archivo y
// al recibir mutaciones, y el archivo vuelve a escribirse sin null.
// --- Normalización y persistencia ---

func TestEtiquetasNuncaNull(t *testing.T) {
	srv := nuevoServidor(t)
	defer srv.Close()
	tokenCoord := login(t, srv, "cmendoza")

	// Cuerpo crudo con etiquetas null explícitas.
	req, _ := http.NewRequest(http.MethodPost, srv.URL+"/api/paginas", bytes.NewReader([]byte(
		`{"titulo":"Pruebas y Calidad de Software","programa":"Análisis y Desarrollo de Software (ADSO)","estado":"borrador","autor":"cmendoza","etiquetas":null}`)))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+tokenCoord)
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatalf("post: %v", err)
	}
	cuerpo, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("crear: esperaba 201, got %d", resp.StatusCode)
	}
	var creada map[string]any
	if err := json.Unmarshal(cuerpo, &creada); err != nil {
		t.Fatalf("decode respuesta: %v", err)
	}
	if creada["etiquetas"] == nil {
		t.Fatalf("la respuesta trae etiquetas null: %s", cuerpo)
	}

	// Y el detalle público tampoco.
	detalle := obtenerJSON(t, srv, "/api/paginas/"+creada["id"].(string), "")
	if detalle["etiquetas"] == nil {
		t.Fatalf("el detalle trae etiquetas null: %v", detalle)
	}
}

// Un archivo de datos con etiquetas null (formato antiguo) se normaliza en
// memoria y el archivo se reescribe sin null en la siguiente mutación.
func TestEtiquetasNullEnDiscoSeNormalizan(t *testing.T) {
	dir := t.TempDir()
	ruta := filepath.Join(dir, "paginas.json")
	now := time.Now().Format(time.RFC3339)
	if err := os.WriteFile(ruta, []byte(fmt.Sprintf(
		`[{"id":"pg-1","titulo":"Redes y Conectividad","programa":"Técnico en Sistemas","estado":"revision","autor":"jpalacios","etiquetas":null,"createdAt":%q,"updatedAt":%q}]`, now, now,
	)), 0o644); err != nil {
		t.Fatalf("sembrar archivo: %v", err)
	}

	repo, err := almacenjson.NewRepoGuias(ruta, cripto.NuevoGenerador())
	if err != nil {
		t.Fatalf("repo: %v", err)
	}
	guias := repo.Listar()
	if len(guias) != 1 || guias[0].Etiquetas == nil {
		t.Fatalf("etiquetas en memoria debe ser [] no nil: %+v", guias)
	}
	// Una mutación reescribe el archivo ya sin null.
	if _, err := repo.Crear(dominio.Guia{Titulo: "Didáctica por Momentos Pedagógicos", Programa: "Formación de Instructores", Estado: dominio.EstadoBorrador, Autor: "arestrepo"}); err != nil {
		t.Fatalf("crear: %v", err)
	}
	data, err := os.ReadFile(ruta)
	if err != nil {
		t.Fatalf("leer archivo: %v", err)
	}
	if strings.Contains(string(data), "null") {
		t.Fatalf("el archivo sigue conteniendo null: %s", data)
	}
}

// Los IDs nuevos usan crypto/rand (32 hex) en vez del nanosegundo Unix: sin
// colisiones ni orden predecible.
// --- Migraciones y operaciones internas ---

func TestIDsUnicosConEntropia(t *testing.T) {
	srv := nuevoServidor(t)
	defer srv.Close()
	token := login(t, srv, "cmendoza")

	for i := 0; i < 2; i++ {
		if c := peticion(t, srv, "POST", "/api/paginas", token, dominio.Guia{
			Titulo: "Fundamentos de Programación", Programa: "Análisis y Desarrollo de Software (ADSO)",
			Estado: dominio.EstadoBorrador, Autor: "cmendoza",
		}); c != http.StatusCreated {
			t.Fatalf("crear %d: esperaba 201, got %d", i+1, c)
		}
	}

	lista := obtenerJSON(t, srv, "/api/paginas?limit=100", "")
	vistos := map[string]bool{}
	formato := regexp.MustCompile(`^pg-[0-9a-f]{32}$`)
	for _, item := range lista["paginas"].([]any) {
		id := item.(map[string]any)["id"].(string)
		if id == "pg-1" || id == "pg-2" || id == "pg-3" || id == "pg-4" {
			continue // semilla histórica
		}
		if !formato.MatchString(id) {
			t.Fatalf("formato de id nuevo inesperado: %s", id)
		}
		if vistos[id] {
			t.Fatalf("id duplicado: %s", id)
		}
		vistos[id] = true
	}
	if len(vistos) != 2 {
		t.Fatalf("esperaba 2 ids nuevos, got %d: %v", len(vistos), vistos)
	}
}

// La migración reescribe el autor del nombre legible antiguo al usuario de la
// cuenta; es idempotente y persiste el archivo.
func TestMigrarAutoresAUsuario(t *testing.T) {
	dir := t.TempDir()
	ruta := filepath.Join(dir, "paginas.json")
	now := time.Now().Format(time.RFC3339)
	if err := os.WriteFile(ruta, []byte(fmt.Sprintf(
		`[{"id":"pg-1","titulo":"Redes y Conectividad","programa":"Técnico en Sistemas","estado":"revision","autor":"Instructor Jorge Palacios","etiquetas":["redes"],"createdAt":%q,"updatedAt":%q},{"id":"pg-2","titulo":"Didáctica por Momentos Pedagógicos","programa":"Formación de Instructores","estado":"borrador","autor":"jpalacios","etiquetas":[],"createdAt":%q,"updatedAt":%q}]`,
		now, now, now, now,
	)), 0o644); err != nil {
		t.Fatalf("sembrar archivo: %v", err)
	}

	repoCuentas, err := almacenjson.NewRepoCuentas(filepath.Join(dir, "usuarios.json"), bcryptseguro.NewHasherBcrypt(4))
	if err != nil {
		t.Fatalf("cuentas: %v", err)
	}
	repoGuias, err := almacenjson.NewRepoGuias(ruta, cripto.NuevoGenerador())
	if err != nil {
		t.Fatalf("repo: %v", err)
	}

	n, err := repoGuias.MigrarAutores(repoCuentas.UsuarioDeNombre)
	if err != nil {
		t.Fatalf("migrar: %v", err)
	}
	if n != 1 {
		t.Fatalf("esperaba 1 página migrada, got %d", n)
	}
	if g, ok := repoGuias.Obtener("pg-1"); !ok || g.Autor != "jpalacios" {
		t.Fatalf("autor migrado incorrecto: %q", g.Autor)
	}
	// Idempotente: la segunda pasada no cambia nada.
	if n2, err := repoGuias.MigrarAutores(repoCuentas.UsuarioDeNombre); err != nil || n2 != 0 {
		t.Fatalf("segunda pasada: esperaba 0 migradas sin error, got %d (%v)", n2, err)
	}
	// El archivo en disco quedó migrado.
	data, err := os.ReadFile(ruta)
	if err != nil {
		t.Fatalf("leer archivo: %v", err)
	}
	if strings.Contains(string(data), "Instructor Jorge Palacios") {
		t.Fatalf("el archivo sigue con el nombre antiguo: %s", data)
	}
}

// El guardado atómico no abandona temporales y el archivo siempre queda como
// JSON válido tras mutaciones repetidas.
func TestEscrituraAtomicaSinTemporales(t *testing.T) {
	dir := t.TempDir()
	ruta := filepath.Join(dir, "paginas.json")
	repo, err := almacenjson.NewRepoGuias(ruta, cripto.NuevoGenerador()) // siembra + primer guardado atómico
	if err != nil {
		t.Fatalf("repo: %v", err)
	}
	for i := 0; i < 3; i++ {
		if _, err := repo.Crear(dominio.Guia{
			Titulo: "Fundamentos de Programación", Programa: "Análisis y Desarrollo de Software (ADSO)",
			Estado: dominio.EstadoBorrador, Autor: "cmendoza",
		}); err != nil {
			t.Fatalf("crear %d: %v", i+1, err)
		}
	}
	entradas, err := os.ReadDir(dir)
	if err != nil {
		t.Fatalf("leer dir: %v", err)
	}
	for _, e := range entradas {
		if strings.HasPrefix(e.Name(), ".paginas.json.tmp-") {
			t.Fatalf("quedó un temporal abandonado: %s", e.Name())
		}
	}
	data, err := os.ReadFile(ruta)
	if err != nil {
		t.Fatalf("leer archivo: %v", err)
	}
	var guias []dominio.Guia
	if err := json.Unmarshal(data, &guias); err != nil {
		t.Fatalf("el archivo quedó corrupto: %v", err)
	}
	if len(guias) != 7 {
		t.Fatalf("esperaba 7 guías (4 semilla + 3), got %d", len(guias))
	}
}

// ActualizarSi valida contra el estado vigente bajo el mismo lock que la
// escritura: si la regla falla, la guía no cambia (TOCTOU cerrado).
func TestActualizarSiValidaEstadoVigente(t *testing.T) {
	repo, err := almacenjson.NewRepoGuias(filepath.Join(t.TempDir(), "paginas.json"), cripto.NuevoGenerador())
	if err != nil {
		t.Fatalf("repo: %v", err)
	}
	creada, err := repo.Crear(dominio.Guia{
		Titulo: "Fundamentos de Programación", Programa: "Análisis y Desarrollo de Software (ADSO)",
		Estado: dominio.EstadoBorrador, Autor: "cmendoza",
	})
	if err != nil {
		t.Fatalf("crear: %v", err)
	}

	// Edición válida contra un borrador.
	_, encontrada, err := repo.ActualizarSi(creada.ID, func(ex dominio.Guia) (dominio.Guia, error) {
		if ex.Estado != dominio.EstadoBorrador {
			return dominio.Guia{}, aplicacion.ErrorRegla{Msg: "solo puedes editar tus propias guías"}
		}
		return dominio.Guia{Titulo: creada.Titulo, Programa: creada.Programa, Estado: dominio.EstadoRevision, Autor: creada.Autor}, nil
	})
	if err != nil || !encontrada {
		t.Fatalf("primera actualización: err=%v encontrada=%v", err, encontrada)
	}

	// Otra petición publica la guía entre tanto.
	if _, _, err := repo.ActualizarSi(creada.ID, func(dominio.Guia) (dominio.Guia, error) {
		return dominio.Guia{Titulo: creada.Titulo, Programa: creada.Programa, Estado: dominio.EstadoPublicada, Autor: creada.Autor}, nil
	}); err != nil {
		t.Fatalf("publicar: %v", err)
	}

	// El PUT en curso valida contra el estado ya publicado: falla y no toca nada.
	_, encontrada, err = repo.ActualizarSi(creada.ID, func(ex dominio.Guia) (dominio.Guia, error) {
		if ex.Estado != dominio.EstadoBorrador {
			return dominio.Guia{}, aplicacion.ErrorRegla{Msg: "solo la coordinación académica puede modificar una página publicada"}
		}
		return dominio.Guia{Titulo: "título cambiado", Estado: dominio.EstadoBorrador}, nil
	})
	var regla aplicacion.ErrorRegla
	if !errors.As(err, &regla) || encontrada {
		t.Fatalf("esperaba ErrorRegla y sin cambio, got err=%v encontrada=%v", err, encontrada)
	}
	g, _ := repo.Obtener(creada.ID)
	if g.Estado != dominio.EstadoPublicada || g.Titulo != creada.Titulo {
		t.Fatalf("la guía cambió pese a la regla: %+v", g)
	}
}

// La limitación por IP usa X-Forwarded-For solo con un proxy de confianza
// (-proxy); sin él la cabecera falsificable se ignora y manda RemoteAddr.
// --- Protecciones de entrada HTTP ---

func TestXForwardedForSoloConProxyDeConfianza(t *testing.T) {
	srv := nuevoServidorConProxy(t)
	defer srv.Close()
	for i := 0; i < 10; i++ {
		if c := loginConXFF(t, srv, "coordinador", almacenjson.ClaveDemo, "203.0.113.9"); c != http.StatusOK {
			t.Fatalf("login válido %d: esperaba 200, got %d", i+1, c)
		}
	}
	if c := loginConXFF(t, srv, "coordinador", almacenjson.ClaveDemo, "203.0.113.9"); c != http.StatusTooManyRequests {
		t.Fatalf("IP del encabezado agotada: esperaba 429, got %d", c)
	}
	if c := loginConXFF(t, srv, "coordinador", almacenjson.ClaveDemo, "203.0.113.77"); c != http.StatusOK {
		t.Fatalf("otra IP del encabezado tiene su propio límite: esperaba 200, got %d", c)
	}

	// Sin proxy: todas las XFF distintas cuentan contra la IP real de conexión.
	srv2 := nuevoServidor(t)
	defer srv2.Close()
	for i := 0; i < 10; i++ {
		if c := loginConXFF(t, srv2, "coordinador", almacenjson.ClaveDemo, fmt.Sprintf("203.0.113.%d", 50+i)); c != http.StatusOK {
			t.Fatalf("login válido %d sin proxy: esperaba 200, got %d", i+1, c)
		}
	}
	if c := loginConXFF(t, srv2, "coordinador", almacenjson.ClaveDemo, "198.51.100.1"); c != http.StatusTooManyRequests {
		t.Fatalf("XFF falsificada debería ignorarse sin -proxy: esperaba 429, got %d", c)
	}
}

// Los cuerpos de petición se acotan a TamanoMaximoCuerpo (1 MiB): un cuerpo
// gigante responde 400 en vez de agotar la memoria del servidor.
func TestCuerpoGrandeRechazado(t *testing.T) {
	srv := nuevoServidor(t)
	defer srv.Close()
	token := login(t, srv, "cmendoza")

	cuerpo := `{"titulo":"Fundamentos de Programación","programa":"Análisis y Desarrollo de Software (ADSO)","estado":"borrador","autor":"cmendoza","descripcion":"` + strings.Repeat("x", 2<<20) + `"}`
	req, _ := http.NewRequest(http.MethodPost, srv.URL+"/api/paginas", bytes.NewReader([]byte(cuerpo)))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+token)
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatalf("post: %v", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("cuerpo gigante: esperaba 400, got %d", resp.StatusCode)
	}
}

// Rechazar (devolver) exige comentario: sin él 400; con él la guía vuelve a
// borrador y el comentario queda guardado para el instructor.
func TestDevolverRequiereComentario(t *testing.T) {
	srv := nuevoServidor(t)
	defer srv.Close()
	tokenCoord := login(t, srv, "coordinador")

	// pg-3 está en revisión; sin comentario el rechazo no procede.
	if c := peticion(t, srv, "POST", "/api/paginas/pg-3/devolver", tokenCoord,
		map[string]string{"comentario": "   "}); c != http.StatusBadRequest {
		t.Fatalf("devolver sin comentario: esperaba 400, got %d", c)
	}
	if c := peticion(t, srv, "POST", "/api/paginas/pg-3/devolver", tokenCoord, nil); c != http.StatusBadRequest {
		t.Fatalf("devolver sin cuerpo: esperaba 400, got %d", c)
	}

	if c := peticion(t, srv, "POST", "/api/paginas/pg-3/devolver", tokenCoord,
		map[string]string{"comentario": "Falta la rúbrica de evaluación"}); c != http.StatusOK {
		t.Fatalf("devolver con comentario: esperaba 200, got %d", c)
	}
	detalle := obtenerJSON(t, srv, "/api/paginas/pg-3", "")
	if detalle["estado"] != dominio.EstadoBorrador {
		t.Fatalf("estado tras devolver: esperaba borrador, got %v", detalle["estado"])
	}
	if detalle["comentario"] != "Falta la rúbrica de evaluación" {
		t.Fatalf("comentario no guardado: %v", detalle["comentario"])
	}

	// Devolver de nuevo una guía ya en borrador no procede.
	if c := peticion(t, srv, "POST", "/api/paginas/pg-3/devolver", tokenCoord,
		map[string]string{"comentario": "otro"}); c != http.StatusForbidden {
		t.Fatalf("devolver borrador: esperaba 403, got %d", c)
	}
}

// Publicar es exclusivo del instructor y solo desde una guía aprobada: la
// coordinación no publica, el instructor no publica las ajenas ni sin
// aprobación.
func TestPublicarSoloInstructorYAprobadas(t *testing.T) {
	srv := nuevoServidor(t)
	defer srv.Close()
	tokenCoord := login(t, srv, "coordinador")
	tokenCarlos := login(t, srv, "cmendoza")
	tokenJorge := login(t, srv, "jpalacios")

	// La coordinación ya no publica (publicar es del instructor).
	if c := peticion(t, srv, "POST", "/api/paginas/pg-3/publicar", tokenCoord, nil); c != http.StatusForbidden {
		t.Fatalf("coordinador publicó: esperaba 403, got %d", c)
	}

	// El instructor no publica una guía en revisión (sin aprobación).
	if c := peticion(t, srv, "POST", "/api/paginas/pg-3/publicar", tokenJorge, nil); c != http.StatusForbidden {
		t.Fatalf("publicar en revisión: esperaba 403, got %d", c)
	}

	// La coordinación aprueba la guía en revisión de jpalacios.
	if c := peticion(t, srv, "POST", "/api/paginas/pg-3/aprobar", tokenCoord, nil); c != http.StatusOK {
		t.Fatalf("aprobar: esperaba 200, got %d", c)
	}

	// Otro instructor no puede publicar la guía aprobada ajena.
	if c := peticion(t, srv, "POST", "/api/paginas/pg-3/publicar", tokenCarlos, nil); c != http.StatusForbidden {
		t.Fatalf("publicar guía ajena: esperaba 403, got %d", c)
	}

	// El dueño sí puede publicarla.
	if c := peticion(t, srv, "POST", "/api/paginas/pg-3/publicar", tokenJorge, nil); c != http.StatusOK {
		t.Fatalf("publicar guía propia aprobada: esperaba 200, got %d", c)
	}
}
