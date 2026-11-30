package api

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"

	"sena-pedagogica/backend/internal/adaptadores/salida/almacenjson"
	"sena-pedagogica/backend/internal/adaptadores/salida/auditoriajsonl"
	"sena-pedagogica/backend/internal/adaptadores/salida/bcryptseguro"
	"sena-pedagogica/backend/internal/adaptadores/salida/cripto"
	"sena-pedagogica/backend/internal/adaptadores/salida/memoria"
	"sena-pedagogica/backend/internal/aplicacion"
	"sena-pedagogica/backend/internal/dominio"
	"sena-pedagogica/backend/internal/puertos"
)

// Estas funciones preparan un servidor de prueba y evitan repetir la misma
// composición de adaptadores en cada caso.
func nuevoServidor(t *testing.T) *httptest.Server {
	return nuevoServidorGenerico(t, memoria.NewSesiones(), false)
}

func nuevoServidorConSesiones(t *testing.T, sesiones puertos.RepositorioSesiones) *httptest.Server {
	return nuevoServidorGenerico(t, sesiones, false)
}

// nuevoServidorConProxy levanta la API confiando en X-Forwarded-For (como con
// la bandera -proxy de main).
func nuevoServidorConProxy(t *testing.T) *httptest.Server {
	return nuevoServidorGenerico(t, memoria.NewSesiones(), true)
}

// nuevoServidorGenerico compone la arquitectura completa: adaptadores de
// salida sobre archivos temporales, casos de uso y el adaptador HTTP.
func nuevoServidorGenerico(t *testing.T, sesiones puertos.RepositorioSesiones, confiarProxy bool) *httptest.Server {
	return nuevoServidorGenericoConDemo(t, sesiones, confiarProxy, true)
}

func nuevoServidorGenericoConDemo(t *testing.T, sesiones puertos.RepositorioSesiones, confiarProxy, mostrarDemo bool) *httptest.Server {
	t.Helper()
	dir := t.TempDir()
	hasher := bcryptseguro.NewHasherBcrypt(4) // costo bajo: sembrar 10 cuentas no debe tardar
	repoGuias, err := almacenjson.NewRepoGuias(filepath.Join(dir, "paginas.json"), cripto.NuevoGenerador())
	if err != nil {
		t.Fatalf("repo guías: %v", err)
	}
	repoCuentas, err := almacenjson.NewRepoCuentas(filepath.Join(dir, "usuarios.json"), hasher)
	if err != nil {
		t.Fatalf("repo cuentas: %v", err)
	}
	registro := auditoriajsonl.NewAuditoria(filepath.Join(dir, "auditoria.jsonl"))
	limitador := memoria.NewLimitadorLogin()

	mux := http.NewServeMux()
	RegistrarRutas(mux, Dependencias{
		Guias:        aplicacion.NewServicioGuias(repoGuias, repoCuentas, registro),
		Acceso:       aplicacion.NewServicioAcceso(sesiones, repoCuentas, hasher, limitador, registro),
		Consulta:     aplicacion.NewServicioConsultaConDemo(repoCuentas, registro, almacenjson.ClaveDemo, mostrarDemo),
		Sesiones:     sesiones,
		Cuentas:      repoCuentas,
		ConfiarProxy: confiarProxy,
	})
	servidor := httptest.NewServer(EncabezadosSeguridad(Cors(nil)(LimiteCuerpo(TamanoMaximoCuerpo)(mux))))
	t.Cleanup(servidor.Close) // los tests no necesitan defer srv.Close()
	return servidor
}

func login(t *testing.T, servidor *httptest.Server, usuario string) string {
	t.Helper()
	cuerpo, _ := json.Marshal(map[string]string{"usuario": usuario, "clave": almacenjson.ClaveDemo})
	respuesta, err := http.Post(servidor.URL+"/api/login", "application/json", bytes.NewReader(cuerpo))
	if err != nil {
		t.Fatalf("login %s: %v", usuario, err)
	}
	defer respuesta.Body.Close()
	var resultado struct {
		Token string `json:"token"`
	}
	if err := json.NewDecoder(respuesta.Body).Decode(&resultado); err != nil || resultado.Token == "" {
		t.Fatalf("login %s: token vacío", usuario)
	}
	return resultado.Token
}

// loginClave intenta iniciar sesión con credenciales arbitrarias y devuelve
// el código de estado.
func loginClave(t *testing.T, servidor *httptest.Server, usuario, clave string) int {
	t.Helper()
	cuerpo, _ := json.Marshal(map[string]string{"usuario": usuario, "clave": clave})
	respuesta, err := http.Post(servidor.URL+"/api/login", "application/json", bytes.NewReader(cuerpo))
	if err != nil {
		t.Fatalf("login %s: %v", usuario, err)
	}
	defer respuesta.Body.Close()
	return respuesta.StatusCode
}

// loginConXFF inicia sesión simulando una X-Forwarded-For (o sin cabecera).
func loginConXFF(t *testing.T, servidor *httptest.Server, usuario, clave, xff string) int {
	t.Helper()
	cuerpo, _ := json.Marshal(map[string]string{"usuario": usuario, "clave": clave})
	request, _ := http.NewRequest(http.MethodPost, servidor.URL+"/api/login", bytes.NewReader(cuerpo))
	request.Header.Set("Content-Type", "application/json")
	if xff != "" {
		request.Header.Set("X-Forwarded-For", xff)
	}
	respuesta, err := http.DefaultClient.Do(request)
	if err != nil {
		t.Fatalf("login %s: %v", usuario, err)
	}
	defer respuesta.Body.Close()
	return respuesta.StatusCode
}

// guiaBorrador arma una guía de borrador válida para el catálogo ADSO.
// Los tests no dependen del catálogo en sí: solo necesitan un tema válido,
// así que ningún literal queda acoplado a cambios del catálogo.
func guiaBorrador(tema, autor string) dominio.Guia {
	return dominio.Guia{
		Titulo:   tema,
		Programa: "Análisis y Desarrollo de Software (ADSO)",
		Estado:   dominio.EstadoBorrador,
		Autor:    autor,
	}
}

// guiaRedes arma la edición de pg-3 (Redes y Conectividad, de jpalacios),
// que varios tests de permisos usan como blanco.
func guiaRedes(estado string) dominio.Guia {
	return dominio.Guia{
		Titulo:   "Redes y Conectividad",
		Programa: "Técnico en Sistemas",
		Estado:   estado,
		Autor:    "jpalacios",
	}
}

// crearGuia hace POST /api/paginas con una guía de borrador del catálogo y
// falla si el servidor no responde 201.
func crearGuia(t *testing.T, servidor *httptest.Server, token, tema, autor string) {
	t.Helper()
	if codigo := peticion(t, servidor, http.MethodPost, "/api/paginas", token, guiaBorrador(tema, autor)); codigo != http.StatusCreated {
		t.Fatalf("crear %q: esperaba 201, got %d", tema, codigo)
	}
}

// enteroDe extrae un número de un envelope JSON decodificado (los números
// llegan como float64 desde el decodificador genérico).
func enteroDe(envelope map[string]any, clave string) int {
	return int(envelope[clave].(float64))
}

// peticion ejecuta una petición autenticada y devuelve el código de estado.
func peticion(t *testing.T, servidor *httptest.Server, metodo, ruta, token string, cuerpo any) int {
	t.Helper()
	codigo, _ := peticionCuerpo(t, servidor, metodo, ruta, token, cuerpo)
	return codigo
}

// peticionCuerpo ejecuta una petición autenticada (cuerpo serializable con
// json.Marshal) y devuelve el código junto con el cuerpo crudo de la
// respuesta, para asserts sobre el JSON exacto.
func peticionCuerpo(t *testing.T, servidor *httptest.Server, metodo, ruta, token string, cuerpo any) (int, []byte) {
	t.Helper()
	var datos []byte
	if cuerpo != nil {
		datos, _ = json.Marshal(cuerpo)
	}
	return peticionCruda(t, servidor, metodo, ruta, token, datos)
}

// peticionCruda ejecuta una petición autenticada con un cuerpo JSON ya
// serializado (útil para nulls explícitos y cuerpos gigantes).
func peticionCruda(t *testing.T, servidor *httptest.Server, metodo, ruta, token string, cuerpo []byte) (int, []byte) {
	t.Helper()
	request, _ := http.NewRequest(metodo, servidor.URL+ruta, bytes.NewReader(cuerpo))
	request.Header.Set("Content-Type", "application/json")
	if token != "" {
		request.Header.Set("Authorization", "Bearer "+token)
	}
	respuesta, err := http.DefaultClient.Do(request)
	if err != nil {
		t.Fatalf("%s %s: %v", metodo, ruta, err)
	}
	defer respuesta.Body.Close()
	datos, err := io.ReadAll(respuesta.Body)
	if err != nil {
		t.Fatalf("%s %s: leer cuerpo: %v", metodo, ruta, err)
	}
	return respuesta.StatusCode, datos
}

// estadoDe hace GET /api/paginas/{id} y devuelve el estado.
func estadoDe(t *testing.T, servidor *httptest.Server, id string) string {
	t.Helper()
	return obtenerJSON(t, servidor, "/api/paginas/"+id, "")["estado"].(string)
}

func paginaInhabilitada(t *testing.T, servidor *httptest.Server, id string) bool {
	t.Helper()
	respuesta, err := http.Get(servidor.URL + "/api/paginas/" + id)
	if err != nil {
		t.Fatalf("get %s: %v", id, err)
	}
	defer respuesta.Body.Close()
	var guia dominio.Guia
	if err := json.NewDecoder(respuesta.Body).Decode(&guia); err != nil {
		t.Fatalf("decode %s: %v", id, err)
	}
	return guia.Inhabilitada
}

// obtenerJSON ejecuta un GET (opcionalmente autenticado) y decodifica la
// respuesta JSON en un mapa genérico.
func obtenerJSON(t *testing.T, servidor *httptest.Server, ruta, token string) map[string]any {
	t.Helper()
	request, _ := http.NewRequest(http.MethodGet, servidor.URL+ruta, nil)
	if token != "" {
		request.Header.Set("Authorization", "Bearer "+token)
	}
	respuesta, err := http.DefaultClient.Do(request)
	if err != nil {
		t.Fatalf("GET %s: %v", ruta, err)
	}
	defer respuesta.Body.Close()
	if respuesta.StatusCode != http.StatusOK {
		t.Fatalf("GET %s: esperaba 200, got %d", ruta, respuesta.StatusCode)
	}
	var resultado map[string]any
	if err := json.NewDecoder(respuesta.Body).Decode(&resultado); err != nil {
		t.Fatalf("GET %s: decode: %v", ruta, err)
	}
	return resultado
}
