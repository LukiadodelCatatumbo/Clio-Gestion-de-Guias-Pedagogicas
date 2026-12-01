package dominio

import "strings"

// Roles de usuario del sistema.
const (
	RolCoordinador = "coordinador"
	RolInstructor  = "instructor"
	RolSuperadmin  = "superadmin"
)

// EtiquetasRoles son los nombres legibles de cada rol, compartidos con el
// frontend vía GET /api/config (el frontend no replica estos valores).
var etiquetasRoles = map[string]string{
	RolSuperadmin:  "Superadministrador",
	RolCoordinador: "Coordinación Académica",
	RolInstructor:  "Instructor",
}

// EtiquetasRoles devuelve una copia de las etiquetas legibles por rol.
func EtiquetasRoles() map[string]string {
	copia := make(map[string]string, len(etiquetasRoles))
	for rol, etiqueta := range etiquetasRoles {
		copia[rol] = etiqueta
	}
	return copia
}

// Usuario es una cuenta de acceso a la plataforma. La identidad es el campo
// Usuario (lo que viaja en el token de sesión y se guarda como autor de las
// guías); Nombre es solo la etiqueta legible.
type Usuario struct {
	Usuario   string `json:"usuario"`
	Nombre    string `json:"nombre"` // Nombre que aparece como autor de sus guías
	Rol       string `json:"rol"`
	ClaveHash string `json:"hash"` // bcrypt; nunca se expone por la API
}

// AutorInfo identifica a un instructor: el usuario es la identidad estable
// (lo que se guarda en la guía) y el nombre, su etiqueta legible.
type AutorInfo struct {
	Usuario string `json:"usuario"`
	Nombre  string `json:"nombre"`
}

// RegistroAuditoria es una entrada del registro: quién hizo qué y cuándo.
type RegistroAuditoria struct {
	Fecha   string `json:"fecha"` // RFC3339
	Usuario string `json:"usuario"`
	Rol     string `json:"rol,omitempty"` // rol actual de la cuenta al consultar
	Accion  string `json:"accion"`
	Detalle string `json:"detalle,omitempty"`
}

// NormalizarUsuario unifica el formato del nombre de usuario para los
// contadores del limitador de login (insensible a mayúsculas).
func NormalizarUsuario(usuario string) string {
	return strings.ToLower(strings.TrimSpace(usuario))
}
