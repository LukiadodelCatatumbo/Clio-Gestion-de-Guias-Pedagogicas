package api

import (
	"encoding/json"
	"errors"
	"net"
	"net/http"
	"strconv"
	"strings"

	"sena-pedagogica/backend/internal/aplicacion"
	"sena-pedagogica/backend/internal/dominio"
	"sena-pedagogica/backend/internal/puertos"
)

type Dependencias struct {
	Guias        *aplicacion.ServicioGuias
	Acceso       *aplicacion.ServicioAcceso
	Consulta     *aplicacion.ServicioConsulta
	Sesiones     puertos.RepositorioSesiones
	Cuentas      puertos.RepositorioCuentas
	ConfiarProxy bool
}

func enteroEn(s string, def int) int {
	if s == "" {
		return def
	}
	n, err := strconv.Atoi(s)
	if err != nil {
		return def
	}
	return n
}

func Cors(originsPermitidos []string) func(http.Handler) http.Handler {
	permitidos := map[string]bool{}
	for _, o := range originsPermitidos {
		permitidos[strings.TrimRight(o, "/")] = true
	}
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			origen := r.Header.Get("Origin")
			if origen != "" && permitidos[strings.TrimRight(origen, "/")] {
				w.Header().Set("Access-Control-Allow-Origin", origen)
				w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
				w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
			}
			if r.Method == http.MethodOptions {
				w.WriteHeader(http.StatusNoContent)
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

// EncabezadosSeguridad agrega defensas del navegador que no dependen del
// estado de la sesión. La política CSP permite las fuentes institucionales
// usadas por la interfaz y los estilos inline generados por React; no permite
// scripts inline ni contenido embebido en iframes.
func EncabezadosSeguridad(next http.Handler) http.Handler {
	return EncabezadosSeguridadConHSTS(next, false)
}

// EncabezadosSeguridadConHSTS permite activar HSTS únicamente cuando el
// servidor sabe que está atendiendo directamente sobre HTTPS.
func EncabezadosSeguridadConHSTS(next http.Handler, hsts bool) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Security-Policy", "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
		w.Header().Set("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
		if hsts {
			w.Header().Set("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
		}
		next.ServeHTTP(w, r)
	})
}

func ipDe(r *http.Request, confiarProxy bool) string {
	if confiarProxy {
		if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
			if primera := strings.TrimSpace(strings.Split(xff, ",")[0]); primera != "" {
				return primera
			}
		}
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

const TamanoMaximoCuerpo = 1 << 20

func LimiteCuerpo(max int64) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			r.Body = http.MaxBytesReader(w, r.Body, max)
			next.ServeHTTP(w, r)
		})
	}
}

// RegistrarRutas conecta las rutas con los servicios. Cada grupo reúne una
// responsabilidad: acceso, guías y consultas.
func RegistrarRutas(mux *http.ServeMux, dependencias Dependencias) {
	registrarRutasAcceso(mux, dependencias)
	registrarRutasGuias(mux, dependencias)
	registrarRutasConsulta(mux, dependencias)
}

func registrarRutasAcceso(mux *http.ServeMux, deps Dependencias) {
	mux.HandleFunc("POST /api/login", func(w http.ResponseWriter, r *http.Request) {
		var credenciales struct {
			Usuario string `json:"usuario"`
			Clave   string `json:"clave"`
		}
		if !decodificarJSON(w, r, &credenciales) {
			return
		}
		resultado, err := deps.Acceso.Login(credenciales.Usuario, credenciales.Clave, ipDe(r, deps.ConfiarProxy))
		if err != nil {
			responderErrorLogin(w, err)
			return
		}
		respuesta := usuarioRespuesta(resultado.Usuario)
		respuesta["token"] = resultado.Token
		respuesta["expiraEn"] = resultado.ExpiraEn
		writeJSON(w, http.StatusOK, respuesta)
	})

	mux.HandleFunc("POST /api/logout", func(w http.ResponseWriter, r *http.Request) {
		deps.Acceso.Logout(tokenDe(r))
		w.WriteHeader(http.StatusNoContent)
	})
	mux.HandleFunc("GET /api/me", exigeSesion(deps.Sesiones, deps.Cuentas,
		func(w http.ResponseWriter, r *http.Request, usuario dominio.Usuario) {
			writeJSON(w, http.StatusOK, usuarioRespuesta(usuario))
		}))
}

func registrarRutasGuias(mux *http.ServeMux, deps Dependencias) {
	mux.HandleFunc("GET /api/paginas", func(w http.ResponseWriter, r *http.Request) {
		consulta := r.URL.Query()
		lista := deps.Guias.Listar(
			consulta.Get("q"), consulta.Get("estado"), consulta.Get("programa"),
			enteroEn(consulta.Get("page"), 1), enteroEn(consulta.Get("limit"), 12),
		)
		vistas := make([]GuiaVista, 0, len(lista.Guias))
		for _, guia := range lista.Guias {
			vistas = append(vistas, vista(deps.Cuentas, guia))
		}
		writeJSON(w, http.StatusOK, envelopePaginado(
			"paginas", vistas, lista.Total, lista.Page, lista.Limit, lista.TotalPaginas))
	})

	mux.HandleFunc("GET /api/paginas/{id}", func(w http.ResponseWriter, r *http.Request) {
		guia, err := deps.Guias.Obtener(r.PathValue("id"))
		if err != nil {
			responderError(w, err, "no se pudo consultar")
			return
		}
		responderGuia(w, deps, http.StatusOK, guia)
	})

	mux.Handle("POST /api/paginas", exigePermiso(deps.Sesiones, deps.Cuentas, dominio.AccionCrear,
		"solo los instructores pueden crear guías",
		guardarGuia(deps, http.StatusCreated, deps.Guias.Crear)))
	mux.Handle("PUT /api/paginas/{id}", exigePermiso(deps.Sesiones, deps.Cuentas, dominio.AccionEditar,
		"solo los instructores pueden editar sus propias guías",
		func(w http.ResponseWriter, r *http.Request, usuario dominio.Usuario) {
			var guia dominio.Guia
			if !decodificarJSON(w, r, &guia) {
				return
			}
			actualizada, err := deps.Guias.Editar(usuario, r.PathValue("id"), guia)
			responderResultadoGuia(w, deps, http.StatusOK, actualizada, err, msgGuardadoFallido)
		}))

	mux.Handle("POST /api/paginas/{id}/aprobar", exigePermiso(deps.Sesiones, deps.Cuentas, dominio.AccionAprobar,
		"solo la coordinación académica puede aprobar o rechazar guías",
		accionGuia(deps, deps.Guias.Aprobar)))
	mux.Handle("POST /api/paginas/{id}/devolver", exigePermiso(deps.Sesiones, deps.Cuentas, dominio.AccionAprobar,
		"solo la coordinación académica puede aprobar o rechazar guías",
		devolverGuia(deps)))
	mux.Handle("POST /api/paginas/{id}/publicar", exigePermiso(deps.Sesiones, deps.Cuentas, dominio.AccionPublicar,
		"solo el instructor responsable puede publicar su guía",
		accionGuia(deps, deps.Guias.Publicar)))
	mux.Handle("POST /api/paginas/{id}/inhabilitar", exigePermiso(deps.Sesiones, deps.Cuentas, dominio.AccionInhabilitar,
		"solo el superadministrador puede inhabilitar o habilitar páginas",
		inhabilitarGuia(deps)))
	mux.Handle("DELETE /api/paginas/{id}", exigePermiso(deps.Sesiones, deps.Cuentas, dominio.AccionEliminar,
		"solo el superadministrador puede eliminar guías",
		eliminarGuia(deps)))
}

func registrarRutasConsulta(mux *http.ServeMux, deps Dependencias) {
	mux.HandleFunc("GET /api/config", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, deps.Consulta.Configuracion())
	})
	mux.Handle("GET /api/auditoria", exigePermiso(deps.Sesiones, deps.Cuentas, dominio.AccionAuditoria,
		"solo la coordinación académica o el superadministrador pueden consultar la auditoría",
		func(w http.ResponseWriter, r *http.Request, usuario dominio.Usuario) {
			parametros := r.URL.Query()
			filtro := dominio.FiltroAuditoria{
				Usuario: strings.TrimSpace(parametros.Get("usuario")),
				Accion:  strings.TrimSpace(parametros.Get("accion")),
				Page:    enteroEn(parametros.Get("page"), 1),
				Limit:   enteroEn(parametros.Get("limit"), 50),
				// La coordinación consulta la auditoría para seguir el flujo
				// de las guías; los eventos de sesión son la vista de
				// seguridad del superadministrador (regla del dominio).
				SinSesion: !dominio.VeAuditoriaCompleta(usuario.Rol),
			}
			lista := deps.Consulta.RegistrosAuditoria(filtro)
			writeJSON(w, http.StatusOK, envelopePaginado(
				"registros", lista.Registros, lista.Total, lista.Page, lista.Limit, lista.TotalPaginas))
		}))
	mux.HandleFunc("GET /api/temas", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, deps.Consulta.Catalogo())
	})
	mux.HandleFunc("GET /api/instructores", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]any{"instructores": deps.Consulta.Instructores()})
	})
	mux.HandleFunc("GET /api/stats", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, deps.Guias.Estadisticas())
	})
	mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})
}

// Estas funciones permiten reutilizar la respuesta HTTP común de las guías.

// msgGuardadoFallido es el mensaje del 500 genérico cuando un caso de uso de
// mutación falla de forma inesperada (los errores de negocio llevan su
// propio mensaje vía responderError).
const msgGuardadoFallido = "no se pudo guardar"

type guardarGuiaFn func(dominio.Usuario, dominio.Guia) (dominio.Guia, error)
type accionGuiaFn func(dominio.Usuario, string) (dominio.Guia, error)

func guardarGuia(deps Dependencias, status int, guardar guardarGuiaFn) handlerConUsuario {
	return func(w http.ResponseWriter, r *http.Request, usuario dominio.Usuario) {
		var guia dominio.Guia
		if !decodificarJSON(w, r, &guia) {
			return
		}
		guardada, err := guardar(usuario, guia)
		responderResultadoGuia(w, deps, status, guardada, err, msgGuardadoFallido)
	}
}

func accionGuia(deps Dependencias, ejecutar accionGuiaFn) handlerConUsuario {
	return func(w http.ResponseWriter, r *http.Request, usuario dominio.Usuario) {
		guia, err := ejecutar(usuario, r.PathValue("id"))
		responderResultadoGuia(w, deps, http.StatusOK, guia, err, msgGuardadoFallido)
	}
}

func devolverGuia(deps Dependencias) handlerConUsuario {
	return func(w http.ResponseWriter, r *http.Request, usuario dominio.Usuario) {
		var cuerpo struct {
			Comentario string `json:"comentario"`
		}
		if !decodificarJSON(w, r, &cuerpo) {
			return
		}
		guia, err := deps.Guias.Devolver(usuario, r.PathValue("id"), cuerpo.Comentario)
		responderResultadoGuia(w, deps, http.StatusOK, guia, err, msgGuardadoFallido)
	}
}

func inhabilitarGuia(deps Dependencias) handlerConUsuario {
	return func(w http.ResponseWriter, r *http.Request, usuario dominio.Usuario) {
		var cuerpo struct {
			Inhabilitada bool `json:"inhabilitada"`
		}
		if !decodificarJSON(w, r, &cuerpo) {
			return
		}
		guia, err := deps.Guias.Inhabilitar(usuario, r.PathValue("id"), cuerpo.Inhabilitada)
		responderResultadoGuia(w, deps, http.StatusOK, guia, err, msgGuardadoFallido)
	}
}

func eliminarGuia(deps Dependencias) handlerConUsuario {
	return func(w http.ResponseWriter, r *http.Request, usuario dominio.Usuario) {
		if _, err := deps.Guias.Eliminar(usuario, r.PathValue("id")); err != nil {
			responderError(w, err, "no se pudo eliminar")
			return
		}
		w.WriteHeader(http.StatusNoContent)
	}
}

func decodificarJSON(w http.ResponseWriter, r *http.Request, destino any) bool {
	if err := json.NewDecoder(r.Body).Decode(destino); err != nil {
		writeError(w, http.StatusBadRequest, "JSON inválido")
		return false
	}
	return true
}

func responderGuia(w http.ResponseWriter, deps Dependencias, status int, guia dominio.Guia) {
	writeJSON(w, status, vista(deps.Cuentas, guia))
}

func responderResultadoGuia(w http.ResponseWriter, deps Dependencias, status int, guia dominio.Guia, err error, mensaje string) {
	if err != nil {
		responderError(w, err, mensaje)
		return
	}
	responderGuia(w, deps, status, guia)
}

func responderErrorLogin(w http.ResponseWriter, err error) {
	if errors.Is(err, aplicacion.ErrCrearSesion) {
		writeError(w, http.StatusInternalServerError, "no se pudo iniciar la sesión")
		return
	}
	var peticiones aplicacion.ErrorPeticiones
	if errors.As(err, &peticiones) {
		writeError(w, http.StatusTooManyRequests, peticiones.Error())
		return
	}
	var bloqueo aplicacion.ErrorCuentaBloqueada
	if errors.As(err, &bloqueo) {
		writeError(w, http.StatusTooManyRequests, bloqueo.Error())
		return
	}
	writeError(w, http.StatusUnauthorized, aplicacion.ErrCredencialesInvalidas.Error())
}

func tokenDe(r *http.Request) string {
	return strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
}

// envelopePaginado arma la respuesta estándar de los listados paginados:
// la clave para los ítems + total, página, límite y total de páginas.
func envelopePaginado(clave string, items any, total, page, limit, totalPaginas int) map[string]any {
	return map[string]any{
		clave: items, "total": total, "page": page,
		"limit": limit, "totalPaginas": totalPaginas,
	}
}
