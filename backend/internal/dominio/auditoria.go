package dominio

// Acciones de la auditoría que no forman parte de la matriz de permisos.
// Las acciones de guías (crear, editar, aprobar, publicar, inhabilitar,
// eliminar) ya tienen constantes en reglas.go y se reutilizan aquí.
const (
	AccionLogin        = "login"
	AccionLoginFallido = "login_fallido"
	AccionLogout       = "logout"
	AccionDevolver     = "devolver"
	AccionHabilitar    = "habilitar"
)

// DefinicionAccionesAuditoria describe las acciones del registro sobre
// guías con su etiqueta y color para el panel del frontend (misma forma que
// los estados del flujo). Es la fuente de verdad compartida vía
// GET /api/config: el frontend no replica estos valores.
var definicionAccionesAuditoria = map[string]EstadoDef{
	AccionCrear:       {Label: "Creó una guía", Color: "#39a900"},
	AccionEditar:      {Label: "Editó una guía", Color: "#00a3af"},
	AccionAprobar:     {Label: "Aprobó una guía", Color: "#00a3af"},
	AccionDevolver:    {Label: "Devolvió una guía", Color: "#ff9d2e"},
	AccionPublicar:    {Label: "Publicó una guía", Color: "#39a900"},
	AccionInhabilitar: {Label: "Inhabilitó una guía", Color: "#d9534f"},
	AccionHabilitar:   {Label: "Habilitó una guía", Color: "#39a900"},
	AccionEliminar:    {Label: "Eliminó una guía", Color: "#d9534f"},
}

// DefinicionAccionesSesion describe los eventos de autenticación del
// registro. Se exponen aparte porque no todos los roles los consultan:
// la coordinación sigue el flujo académico de las guías y los eventos de
// sesión solo interesan al superadministrador (su vista de seguridad).
var definicionAccionesSesion = map[string]EstadoDef{
	AccionLogin:        {Label: "Inició sesión", Color: "#b0b8c4"},
	AccionLoginFallido: {Label: "Login fallido", Color: "#d9534f"},
	AccionLogout:       {Label: "Cerró sesión", Color: "#b0b8c4"},
}

// DefinicionAccionesAuditoria devuelve una copia de las acciones de negocio.
func DefinicionAccionesAuditoria() map[string]EstadoDef {
	return copiarDefinicionesEstado(definicionAccionesAuditoria)
}

// DefinicionAccionesSesion devuelve una copia de las acciones de sesión.
func DefinicionAccionesSesion() map[string]EstadoDef {
	return copiarDefinicionesEstado(definicionAccionesSesion)
}

func copiarDefinicionesEstado(origen map[string]EstadoDef) map[string]EstadoDef {
	copia := make(map[string]EstadoDef, len(origen))
	for clave, definicion := range origen {
		copia[clave] = definicion
	}
	return copia
}

// EsAccionDeSesion dice si la acción es un evento de autenticación
// (login, login_fallido, logout) y no una acción sobre guías.
func EsAccionDeSesion(accion string) bool {
	switch accion {
	case AccionLogin, AccionLoginFallido, AccionLogout:
		return true
	default:
		return false
	}
}

// VeAuditoriaCompleta dice si el rol consulta también los eventos de
// sesión del registro o solo las acciones sobre guías.
func VeAuditoriaCompleta(rol string) bool {
	return rol == RolSuperadmin
}

// FiltroAuditoria acota la consulta del registro: usuario y acción exactos
// (sin distinguir mayúsculas) y ventana de página. Con SinSesion se excluyen
// los eventos de autenticación. Un filtro vacío no descarta nada.
type FiltroAuditoria struct {
	Usuario   string
	Accion    string
	Page      int
	Limit     int
	SinSesion bool
}

// ListaAuditoria es la página de resultados de la consulta de auditoría con
// sus metadatos de paginación (mismo envelope que la lista de guías: el
// armado JSON lo hace el adaptador HTTP).
type ListaAuditoria struct {
	Registros    []RegistroAuditoria
	Total        int
	Page         int
	Limit        int
	TotalPaginas int
}
