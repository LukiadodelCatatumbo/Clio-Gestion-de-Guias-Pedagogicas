package dominio

import "strings"

// catalogoTemas contiene, por programa de formación, los temas
// (competencias) válidos para una guía de aprendizaje. Es la única fuente
// de verdad: el backend rechaza cualquier tema fuera de este catálogo.
var catalogoTemas = map[string][]string{
	"Análisis y Desarrollo de Software (ADSO)": {
		"Fundamentos de Programación",
		"Programación Orientada a Objetos",
		"Estructuras de Datos y Algoritmos",
		"Diseño y Construcción de Bases de Datos",
		"Desarrollo de Software en Ambientes Web",
		"Desarrollo de Aplicaciones Móviles",
		"Análisis y Modelado de Sistemas de Información",
		"Metodologías de Desarrollo de Software",
		"Pruebas y Calidad de Software",
		"Seguridad Informática",
		"Gestión de Proyectos de Software",
		"Despliegue y Operación de Aplicaciones (DevOps)",
	},
	"Técnico en Sistemas": {
		"Instalación y Mantenimiento de Hardware",
		"Redes y Conectividad",
		"Sistemas Operativos",
		"Soporte Técnico y Atención a Usuarios",
		"Cableado Estructurado",
		"Seguridad Informática Básica",
	},
	"Formación de Instructores": {
		"Didáctica por Momentos Pedagógicos",
		"Planeación de Ambientes de Aprendizaje",
		"Evaluación por Evidencias de Aprendizaje",
		"Ambientes Virtuales de Aprendizaje",
		"Formación por Proyectos",
		"Investigación e Innovación Pedagógica",
	},
	"Transversal": {
		"Seguridad y Salud en el Trabajo (SG-SST)",
		"Inglés Aplicado al Sector Productivo",
		"Pensamiento Matemático",
		"Ciencias Básicas Aplicadas",
		"Habilidades Digitales",
		"Competencias Comunicativas",
		"Ética y Ciudadanía",
		"Emprendimiento e Innovación",
	},
}

// OrdenProgramas es el orden de presentación de los programas en la UI.
var ordenProgramas = []string{
	"Análisis y Desarrollo de Software (ADSO)",
	"Técnico en Sistemas",
	"Formación de Instructores",
	"Transversal",
}

// CatalogoTemas devuelve una copia del catálogo para impedir que consumidores
// alteren las reglas de validación compartidas del dominio.
func CatalogoTemas() map[string][]string {
	copia := make(map[string][]string, len(catalogoTemas))
	for programa, temas := range catalogoTemas {
		copia[programa] = append([]string(nil), temas...)
	}
	return copia
}

// OrdenProgramas devuelve una copia del orden de presentación.
func OrdenProgramas() []string {
	return append([]string(nil), ordenProgramas...)
}

// TemaValido indica si el tema pertenece al catálogo del programa indicado.
func TemaValido(programa, tema string) bool {
	tema = strings.TrimSpace(tema)
	for _, t := range catalogoTemas[programa] {
		if strings.EqualFold(t, tema) {
			return true
		}
	}
	return false
}
