package dominio

// MomentoDef define un momento pedagógico base del formato GFPI-F-135 de la
// guía de aprendizaje SENA. El frontend los consume por GET /api/config para
// armar el asistente por secciones; el instructor puede agregar momentos
// adicionales a estos cuatro base.
type MomentoDef struct {
	Nombre      string `json:"nombre"`
	Descripcion string `json:"descripcion"`
}

var momentosPedagogicos = []MomentoDef{
	{
		Nombre:      "Reflexión inicial",
		Descripcion: "Actividades de reflexión inicial: saberes previos, motivación y pregunta problematizadora del tema.",
	},
	{
		Nombre:      "Contextualización",
		Descripcion: "Actividades de contextualización e identificación de los conocimientos necesarios para el aprendizaje.",
	},
	{
		Nombre:      "Apropiación del conocimiento",
		Descripcion: "Actividades de apropiación: práctica, ejercicios y construcción del conocimiento con material de apoyo.",
	},
	{
		Nombre:      "Transferencia del conocimiento",
		Descripcion: "Actividades de transferencia: aplicación del saber en el proyecto formativo o el contexto productivo real.",
	},
}

// MomentosPedagogicos devuelve una copia de los momentos base.
func MomentosPedagogicos() []MomentoDef {
	return append([]MomentoDef(nil), momentosPedagogicos...)
}
