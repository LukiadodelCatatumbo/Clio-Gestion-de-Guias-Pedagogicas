package dominio

import "strings"

// Acciones que un rol puede intentar sobre las guías de aprendizaje
// (y sobre la plataforma: auditoría).
const (
	AccionCrear       = "crear"
	AccionEditar      = "editar"
	AccionEliminar    = "eliminar"
	AccionAprobar     = "aprobar"
	AccionPublicar    = "publicar"
	AccionInhabilitar = "inhabilitar"
	AccionAuditoria   = "auditoria"
)

// matrizPermisos es la única fuente de verdad de qué puede hacer cada rol.
// El servidor la consulta en cada ruta de mutación y también la entrega al
// frontend (login y /api/me) para que la UI gobierne sus botones con las
// mismas reglas. Las reglas que dependen del contenido de la guía
// (propiedad, estado actual) viven en ValidarCreacion y ValidarEdicion.
var matrizPermisos = map[string]map[string]bool{
	// La coordinación no crea ni edita guías: solo las aprueba (o las
	// devuelve con comentario) y consulta la auditoría. Para eliminar,
	// la coordinación pide al superadministrador.
	RolCoordinador: {
		AccionAprobar:   true,
		AccionAuditoria: true,
	},
	// Publicar es exclusivo del instructor y solo sobre guías aprobadas.
	RolInstructor: {
		AccionCrear:    true,
		AccionEditar:   true,
		AccionPublicar: true,
	},
	RolSuperadmin: {
		AccionInhabilitar: true,
		AccionEliminar:    true,
		AccionAuditoria:   true,
	},
}

// TienePermiso indica si el rol puede ejecutar la acción.
func TienePermiso(rol, accion string) bool {
	return matrizPermisos[rol][accion]
}

// PermisosDe devuelve la fila de la matriz del rol (login y /api/me la
// entregan al frontend para que gobierne sus botones con las mismas reglas).
func PermisosDe(rol string) map[string]bool {
	permisos := matrizPermisos[rol]
	copia := make(map[string]bool, len(permisos))
	for accion, permitido := range permisos {
		copia[accion] = permitido
	}
	return copia
}

// ValidarCreacion aplica las reglas de creación que dependen del rol y del
// contenido: un instructor solo puede crear guías a su propio nombre de
// usuario (el campo autor guarda la identidad, no el nombre legible).
// Devuelve el mensaje de error o "" si está permitido.
func ValidarCreacion(usuario Usuario, guia Guia) string {
	if usuario.Rol == RolInstructor && !strings.EqualFold(guia.Autor, usuario.Usuario) {
		return "solo puedes crear guías a tu nombre"
	}
	return ""
}

// ValidarEdicion aplica todas las reglas de edición que dependen del rol y
// del estado actual de la guía (la validación básica del cuerpo ya ocurrió
// antes de llamarla; el "existente" que recibe debe ser el estado vigente de
// la guía, leído bajo el mismo lock que la escritura). Devuelve el mensaje
// de error o "" si está permitido. La edición (PUT) es de instructores: la
// coordinación y el superadmin actúan por sus endpoints exclusivos.
func ValidarEdicion(usuario Usuario, existente, nueva Guia) string {
	// Una guía inhabilitada por el superadmin no se puede editar.
	if existente.Inhabilitada {
		return "la guía está inhabilitada por el superadministrador"
	}
	if usuario.Rol != RolInstructor {
		return ""
	}
	// El instructor solo edita sus propias guías.
	if !strings.EqualFold(existente.Autor, usuario.Usuario) {
		return "solo puedes editar tus propias guías"
	}
	// Una guía publicada ya no la modifica el instructor: la coordinación
	// debe devolverla para correcciones.
	if existente.Estado == EstadoPublicada {
		return "una guía publicada no se puede modificar; pide a la coordinación que la devuelva"
	}
	// Una guía aprobada espera publicación: si necesita cambios, la
	// coordinación la devuelve con su comentario.
	if existente.Estado == EstadoAprobada {
		return "la guía ya fue aprobada: puedes publicarla o pedir a la coordinación que la devuelva"
	}
	// El instructor no puede reasignar la guía a otro responsable.
	if !strings.EqualFold(nueva.Autor, existente.Autor) {
		return "no puedes cambiar el responsable de la guía"
	}
	// La aprobación la realiza la coordinación académica (endpoint exclusivo).
	if nueva.Estado == EstadoAprobada {
		return "la aprobación la realiza la coordinación académica"
	}
	// Publicar es exclusivo del instructor y solo desde una guía aprobada
	// (endpoint exclusivo): no se publica editando.
	if nueva.Estado == EstadoPublicada {
		return "solo puedes publicar guías tuyas aprobadas por la coordinación"
	}
	return ""
}

// PuedeAprobar es la regla del endpoint de aprobación: solo se aprueban
// guías enviadas a revisión. Devuelve el mensaje de error o "" si procede.
func PuedeAprobar(existente Guia) string {
	if existente.Estado != EstadoRevision {
		return "solo se pueden aprobar guías enviadas a revisión"
	}
	return ""
}

// PuedeDevolver es la regla del endpoint de devolución: la coordinación
// rechaza guías en revisión, aprobadas o publicadas; una guía ya en borrador
// está con el instructor y no procede devolverla de nuevo.
func PuedeDevolver(existente Guia) string {
	if existente.Estado == EstadoBorrador {
		return "la guía ya está en borrador con el instructor"
	}
	return ""
}

// PuedePublicar es la regla del endpoint de publicación: publicar es
// exclusivo del instructor responsable y solo desde una guía aprobada.
func PuedePublicar(usuario Usuario, existente Guia) string {
	if !strings.EqualFold(existente.Autor, usuario.Usuario) {
		return "solo puedes publicar tus propias guías"
	}
	if existente.Estado != EstadoAprobada {
		return "solo se pueden publicar guías aprobadas por la coordinación"
	}
	return ""
}
