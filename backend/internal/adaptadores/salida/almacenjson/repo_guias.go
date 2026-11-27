package almacenjson

import (
	"encoding/json"
	"fmt"
	"os"
	"sort"
	"sync"
	"time"

	"sena-pedagogica/backend/internal/dominio"
	"sena-pedagogica/backend/internal/puertos"
)

// RepoGuias implementa puertos.RepositorioGuias con un archivo JSON
// (data/paginas.json) protegido con mutex. El repositorio asigna ID y
// timestamps, y guarda cada mutación con escritura atómica.
type RepoGuias struct {
	mu    sync.Mutex
	path  string
	guias []dominio.Guia
	ids   puertos.GeneradorIDs
}

var _ puertos.RepositorioGuias = (*RepoGuias)(nil)

func NewRepoGuias(path string, ids puertos.GeneradorIDs) (*RepoGuias, error) {
	r := &RepoGuias{path: path, ids: ids}
	data, err := os.ReadFile(path)
	if err != nil {
		if os.IsNotExist(err) {
			if err2 := r.sembrar(); err2 != nil {
				return nil, err2
			}
			return r, r.guardar()
		}
		return nil, err
	}
	if err := json.Unmarshal(data, &r.guias); err != nil {
		return nil, fmt.Errorf("datos corruptos en %s: %w", path, err)
	}
	for i := range r.guias {
		r.guias[i].Normalizar()
	}
	return r, nil
}

// sembrar carga guías de ejemplo la primera vez que se ejecuta la app.
func (r *RepoGuias) sembrar() error {
	now := time.Now().Format(time.RFC3339)
	r.guias = []dominio.Guia{
		{
			ID:          "pg-1",
			Titulo:      "Fundamentos de Programación",
			Descripcion: "Fundamentos del lenguaje Go orientado a los programas de formación del SENA en análisis y desarrollo de software.",
			Programa:    "Análisis y Desarrollo de Software (ADSO)",
			Contenido:   "En esta página pedagógica encontrarás: 1) Historia y filosofía de Go. 2) Instalación del entorno. 3) Estructuras básicas: variables, funciones y control de flujo. 4) Primer proyecto: API REST con la biblioteca estándar. Recursos recomendados y guías de aprendizaje por momentos pedagógicos.",
			Autor:       "cmendoza", // identidad por usuario (el nombre legible lo resuelven las cuentas)
			Estado:      dominio.EstadoPublicada,
			Etiquetas:   []string{"go", "backend", "programación"},
			CreatedAt:   now,
			UpdatedAt:   now,
		},
		{
			ID:          "pg-2",
			Titulo:      "Didáctica por Momentos Pedagógicos",
			Descripcion: "Guía para instructores sobre la planeación de ambientes de aprendizaje usando la estrategia de momentos pedagógicos del SENA.",
			Programa:    "Formación de Instructores",
			Contenido:   "Estructura de la página: me evocas, me hago saber, me aproximo, me atrevo, y valoro lo aprendido. Incluye plantillas descargables para la planeación de unidades didácticas y ejemplos aplicados a cada perfil de egreso.",
			Autor:       "arestrepo",
			Estado:      dominio.EstadoPublicada,
			Etiquetas:   []string{"didáctica", "planeación", "sena"},
			CreatedAt:   now,
			UpdatedAt:   now,
		},
		{
			ID:          "pg-3",
			Titulo:      "Redes y Conectividad",
			Descripcion: "Material de apoyo para la competencia de instalación y configuración de redes en el perfil de técnicos en sistemas.",
			Programa:    "Técnico en Sistemas",
			Contenido:   "Temas: modelo OSI, direccionamiento IPv4/IPv6, cableado estructurado, configuración básica de routers y switches. Laboratorios virtuales con Packet Tracer y rúbricas de evaluación por evidencias.",
			Autor:       "jpalacios",
			Estado:      dominio.EstadoRevision,
			Etiquetas:   []string{"redes", "sistemas", "laboratorio"},
			CreatedAt:   now,
			UpdatedAt:   now,
		},
		{
			ID:          "pg-4",
			Titulo:      "Seguridad y Salud en el Trabajo (SG-SST)",
			Descripcion: "Página pedagógica transversal sobre la política de seguridad y salud en el trabajo para todos los programas de formación.",
			Programa:    "Transversal",
			Contenido:   "Contenidos: normativa colombiana (Resolución 0312 de 2019), riesgos laborales en ambientes de formación, procedimientos de emergencia en los talleres y responsabilidades de aprendices e instructores.",
			Autor:       "lgomez",
			Estado:      dominio.EstadoBorrador,
			Etiquetas:   []string{"sst", "normativa", "transversal"},
			CreatedAt:   now,
			UpdatedAt:   now,
		},
	}
	return nil
}

// Listar devuelve todas las guías ordenadas por fecha de creación.
func (r *RepoGuias) Listar() []dominio.Guia {
	r.mu.Lock()
	defer r.mu.Unlock()
	out := make([]dominio.Guia, len(r.guias))
	copy(out, r.guias)
	sort.Slice(out, func(i, j int) bool { return out[i].CreatedAt > out[j].CreatedAt })
	return out
}

func (r *RepoGuias) Obtener(id string) (dominio.Guia, bool) {
	r.mu.Lock()
	defer r.mu.Unlock()
	for _, g := range r.guias {
		if g.ID == id {
			return g, true
		}
	}
	return dominio.Guia{}, false
}

func (r *RepoGuias) Crear(g dominio.Guia) (dominio.Guia, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	g.Normalizar()
	g.ID = r.ids.Nuevo()
	now := time.Now().Format(time.RFC3339)
	g.CreatedAt = now
	g.UpdatedAt = now
	r.guias = append(r.guias, g)
	return g, r.guardar()
}

// ActualizarSi aplica mutación sobre la guía id con el mutex tomado durante
// toda la operación (cierra la ventana TOCTOU del par Get+Update): fn recibe
// el estado vigente y decide si el cambio es válido. Si fn devuelve un error
// no se modifica nada y el error viaja tal cual al llamador.
func (r *RepoGuias) ActualizarSi(id string, fn func(existente dominio.Guia) (dominio.Guia, error)) (dominio.Guia, bool, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	for i := range r.guias {
		if r.guias[i].ID == id {
			nueva, err := fn(r.guias[i])
			if err != nil {
				return dominio.Guia{}, false, err
			}
			nueva.Normalizar()
			nueva.ID = id
			nueva.CreatedAt = r.guias[i].CreatedAt
			nueva.UpdatedAt = time.Now().Format(time.RFC3339)
			r.guias[i] = nueva
			return nueva, true, r.guardar()
		}
	}
	return dominio.Guia{}, false, nil
}

// Eliminar quita la guía y la devuelve (para auditar el título realmente
// eliminado, no una copia leída antes con posible carrera).
func (r *RepoGuias) Eliminar(id string) (dominio.Guia, bool, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	for i := range r.guias {
		if r.guias[i].ID == id {
			eliminada := r.guias[i]
			r.guias = append(r.guias[:i], r.guias[i+1:]...)
			return eliminada, true, r.guardar()
		}
	}
	return dominio.Guia{}, false, nil
}

// MigrarAutores reescribe el autor de las guías desde el nombre legible
// ("Instructor Carlos Mendoza", formato antiguo) al usuario de la cuenta
// ("cmendoza", identidad estable). Idempotente: las guías ya migradas no
// cambian porque resolver no encuentra su usuario como nombre. Devuelve
// cuántas guías migró; guarda el archivo solo si hubo cambios.
// Operación de mantenimiento: main la llama directamente al arrancar.
func (r *RepoGuias) MigrarAutores(resolver func(nombre string) (usuario string, ok bool)) (int, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	migradas := 0
	for i := range r.guias {
		if u, ok := resolver(r.guias[i].Autor); ok {
			r.guias[i].Autor = u
			migradas++
		}
	}
	if migradas == 0 {
		return 0, nil
	}
	return migradas, r.guardar()
}

func (r *RepoGuias) guardar() error {
	data, err := json.MarshalIndent(r.guias, "", "  ")
	if err != nil {
		return err
	}
	return escrituraAtomica(r.path, data, 0o644)
}
