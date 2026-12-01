package dominio

import "strings"

// Flujo de una guía de aprendizaje:
//
//	borrador →(instructor envía)→ revisión →(coordinación aprueba)→ aprobada
//	→(instructor publica)→ publicada
//
// La coordinación puede devolver a borrador (con comentario del motivo) desde
// revisión, aprobada o publicada. Publicar es exclusivo del instructor y solo
// desde una guía aprobada.
const (
	EstadoBorrador  = "borrador"
	EstadoRevision  = "revision"
	EstadoAprobada  = "aprobada"
	EstadoPublicada = "publicada"
)

// EstadoDef define la presentación de un estado: etiqueta y color con la
// identidad SENA. Es la fuente de verdad compartida con el frontend vía
// GET /api/config (el frontend no replica estos valores).
type EstadoDef struct {
	Label string `json:"label"`
	Color string `json:"color"`
}

// DefinicionEstados describe los estados del flujo de publicación.
var definicionEstados = map[string]EstadoDef{
	EstadoBorrador:  {Label: "Borrador", Color: "#b0b8c4"},
	EstadoRevision:  {Label: "En revisión", Color: "#ff9d2e"},
	EstadoAprobada:  {Label: "Aprobada", Color: "#00a3af"},
	EstadoPublicada: {Label: "Publicada", Color: "#39a900"},
}

// DefinicionEstados devuelve una copia de la presentación de los estados.
func DefinicionEstados() map[string]EstadoDef {
	copia := make(map[string]EstadoDef, len(definicionEstados))
	for estado, definicion := range definicionEstados {
		copia[estado] = definicion
	}
	return copia
}

// Momento es una sección del contenido pedagógico de la guía (formato
// GFPI-F-135): el asistente del frontend las llena una a una y el instructor
// puede agregar momentos adicionales a los base.
type Momento struct {
	Nombre    string `json:"nombre"`
	Contenido string `json:"contenido"`
}

// Guia es una guía de aprendizaje (página pedagógica) del SENA: material
// asociado a un programa de formación.
type Guia struct {
	ID           string    `json:"id"`
	Titulo       string    `json:"titulo"`
	Descripcion  string    `json:"descripcion"`
	Programa     string    `json:"programa"`
	Contenido    string    `json:"contenido"`
	Autor        string    `json:"autor"` // Usuario de la cuenta instructora responsable
	Estado       string    `json:"estado"`
	Etiquetas    []string  `json:"etiquetas"`
	Momentos     []Momento `json:"momentos"`
	Comentario   string    `json:"comentario"` // Motivo de devolución de la coordinación
	Inhabilitada bool      `json:"inhabilitada"`
	CreatedAt    string    `json:"createdAt"`
	UpdatedAt    string    `json:"updatedAt"`
}

// Normalizar garantiza invariantes al leer o recibir una guía: etiquetas y
// momentos nunca quedan como null en JSON (el frontend itera las listas),
// se guardan siempre como []; las etiquetas se recortan y sin vacías (la
// interfaz muestra cada una como #etiqueta).
func (g *Guia) Normalizar() {
	if g.Etiquetas == nil {
		g.Etiquetas = []string{}
	}
	limpias := make([]string, 0, len(g.Etiquetas))
	for _, e := range g.Etiquetas {
		if e = strings.TrimSpace(e); e != "" {
			limpias = append(limpias, e)
		}
	}
	g.Etiquetas = limpias
	if g.Momentos == nil {
		g.Momentos = []Momento{}
	}
}
