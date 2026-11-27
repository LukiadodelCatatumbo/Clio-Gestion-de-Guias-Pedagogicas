package aplicacion

import (
	"strings"

	"sena-pedagogica/backend/internal/dominio"
	"sena-pedagogica/backend/internal/puertos"
)

// ServicioGuias agrupa los casos de uso de las guías de aprendizaje: valida
// las reglas de negocio (dominio), persiste por los puertos y registra la
// auditoría. El adaptador HTTP solo traduce transporte: aquí está toda la
// orquestación.
type ServicioGuias struct {
	guias     puertos.RepositorioGuias
	cuentas   puertos.RepositorioCuentas
	auditoria puertos.Auditoria
}

func NewServicioGuias(guias puertos.RepositorioGuias, cuentas puertos.RepositorioCuentas, auditoria puertos.Auditoria) *ServicioGuias {
	return &ServicioGuias{guias: guias, cuentas: cuentas, auditoria: auditoria}
}

// Estadisticas resume las guías por estado para el dashboard.
type Estadisticas struct {
	Total       int            `json:"total"`
	PorEstado   map[string]int `json:"porEstado"`
	PorPrograma map[string]int `json:"porPrograma"`
}

// ListaGuias es el resultado paginado del listado público.
type ListaGuias struct {
	Guias        []dominio.Guia
	Total        int
	Page         int
	Limit        int
	TotalPaginas int
}

// Listar aplica los filtros opcionales (q en título+descripción+etiquetas,
// estado exacto, programa insensible a mayúsculas) y pagina con limit
// acotado a 1..100.
func (servicio *ServicioGuias) Listar(texto, estado, programa string, page, limit int) ListaGuias {
	texto = strings.ToLower(texto)
	var filtradas []dominio.Guia
	for _, guia := range servicio.guias.Listar() {
		if estado != "" && guia.Estado != estado {
			continue
		}
		if programa != "" && !strings.EqualFold(guia.Programa, programa) {
			continue
		}
		if texto != "" && !strings.Contains(strings.ToLower(guia.Titulo+" "+guia.Descripcion+" "+strings.Join(guia.Etiquetas, " ")), texto) {
			continue
		}
		filtradas = append(filtradas, guia)
	}
	total := len(filtradas)
	if page < 1 {
		page = 1
	}
	if limit < 1 {
		limit = 12
	}
	if limit > 100 {
		limit = 100
	}
	totalPaginas := 0
	if total > 0 {
		totalPaginas = (total-1)/limit + 1 // techo de total/limit, sin desborde
	}
	// Una página fuera del rango (o con un valor absurdo del cliente que
	// desbordaría la multiplicación) devuelve la ventana vacía; como page
	// sale del rango antes de multiplicar, (page-1)*limit queda acotado.
	inicio := total
	if page <= totalPaginas {
		inicio = (page - 1) * limit // seguro: (page-1)*limit <= total-1
	}
	fin := inicio + limit
	if fin > total {
		fin = total
	}
	items := filtradas[inicio:fin]
	if items == nil {
		items = []dominio.Guia{}
	}
	return ListaGuias{
		Guias:        items,
		Total:        total,
		Page:         page,
		Limit:        limit,
		TotalPaginas: totalPaginas,
	}
}

// Obtener devuelve la guía por su ID o ErrNoEncontrada.
func (servicio *ServicioGuias) Obtener(id string) (dominio.Guia, error) {
	guia, ok := servicio.guias.Obtener(id)
	if !ok {
		return dominio.Guia{}, ErrNoEncontrada
	}
	return guia, nil
}

// Validar aplica la validación básica del cuerpo: campos obligatorios, estado
// válido, tema del catálogo del programa e instructor registrado.
func (servicio *ServicioGuias) Validar(guia dominio.Guia) error {
	var msg string
	switch {
	case strings.TrimSpace(guia.Titulo) == "":
		msg = "el tema es obligatorio"
	case strings.TrimSpace(guia.Programa) == "":
		msg = "el programa de formación es obligatorio"
	case !estadoValido(guia.Estado):
		msg = "estado inválido (use: borrador, revision o publicada)"
	case !dominio.TemaValido(guia.Programa, guia.Titulo):
		msg = "el tema debe pertenecer al catálogo del programa de formación seleccionado"
	case !servicio.cuentas.InstructorValido(guia.Autor):
		msg = "el instructor responsable debe pertenecer al catálogo de instructores"
	}
	if msg != "" {
		return ErrorValidacion{Msg: msg}
	}
	return nil
}

// estadosValidos se deriva de DefinicionEstados (fuente única, compartida
// con el frontend vía GET /api/config).
var estadosValidos = func() map[string]bool {
	m := make(map[string]bool, len(dominio.DefinicionEstados))
	for e := range dominio.DefinicionEstados {
		m[e] = true
	}
	return m
}()

func estadoValido(estado string) bool { return estadosValidos[estado] }

// Crear valida el cuerpo, aplica la regla de propiedad del instructor y
// persiste; audita la creación.
func (servicio *ServicioGuias) Crear(usuario dominio.Usuario, guia dominio.Guia) (dominio.Guia, error) {
	guia.Normalizar()
	if err := servicio.Validar(guia); err != nil {
		return dominio.Guia{}, err
	}
	if msg := dominio.ValidarCreacion(usuario, guia); msg != "" {
		return dominio.Guia{}, ErrorRegla{Msg: msg}
	}
	creada, err := servicio.guias.Crear(guia)
	if err != nil {
		return dominio.Guia{}, err
	}
	servicio.auditoria.Registrar(usuario.Usuario, dominio.AccionCrear, creada.Titulo)
	return creada, nil
}

// Editar valida el cuerpo y aplica la edición con la validación de negocio
// contra el estado vigente (bajo el mismo lock que la escritura). El estado
// de inhabilitación y el comentario de devolución solo los manejan sus
// endpoints exclusivos: los valores del cliente se sobrescriben con el
// vigente. Al reenviar a revisión se considera atendido el comentario.
func (servicio *ServicioGuias) Editar(usuario dominio.Usuario, id string, guia dominio.Guia) (dominio.Guia, error) {
	guia.Normalizar()
	if err := servicio.Validar(guia); err != nil {
		return dominio.Guia{}, err
	}
	var existente dominio.Guia
	actualizada, encontrada, err := servicio.guias.ActualizarSi(id, func(guiaActual dominio.Guia) (dominio.Guia, error) {
		existente = guiaActual
		if msg := dominio.ValidarEdicion(usuario, guiaActual, guia); msg != "" {
			return dominio.Guia{}, ErrorRegla{Msg: msg}
		}
		guia.Inhabilitada = guiaActual.Inhabilitada
		guia.Comentario = guiaActual.Comentario
		if guia.Estado == dominio.EstadoRevision && guiaActual.Estado != dominio.EstadoRevision {
			guia.Comentario = ""
		}
		return guia, nil
	})
	if err != nil {
		return dominio.Guia{}, err
	}
	if !encontrada {
		return dominio.Guia{}, ErrNoEncontrada
	}
	detalle := guia.Titulo
	if existente.Estado != guia.Estado {
		detalle = guia.Titulo + " (estado: " + existente.Estado + " → " + guia.Estado + ")"
	}
	servicio.auditoria.Registrar(usuario.Usuario, dominio.AccionEditar, detalle)
	return actualizada, nil
}

// actualizarGuia aplica un cambio bajo el lock del repositorio y registra
// quién lo hizo. Los cambios de estado usan siempre este mismo camino.
func (servicio *ServicioGuias) actualizarGuia(usuario dominio.Usuario, id, accion string, cambiar func(dominio.Guia) (dominio.Guia, error)) (dominio.Guia, error) {
	guia, encontrada, err := servicio.guias.ActualizarSi(id, cambiar)
	if err != nil {
		return dominio.Guia{}, err
	}
	if !encontrada {
		return dominio.Guia{}, ErrNoEncontrada
	}
	servicio.auditoria.Registrar(usuario.Usuario, accion, guia.Titulo)
	return guia, nil
}

// Aprobar es el caso de uso de la coordinación: revisión → aprobada.
func (servicio *ServicioGuias) Aprobar(usuario dominio.Usuario, id string) (dominio.Guia, error) {
	return servicio.actualizarGuia(usuario, id, dominio.AccionAprobar, func(guia dominio.Guia) (dominio.Guia, error) {
		if msg := dominio.PuedeAprobar(guia); msg != "" {
			return dominio.Guia{}, ErrorRegla{Msg: msg}
		}
		guia.Estado = dominio.EstadoAprobada
		guia.Comentario = ""
		return guia, nil
	})
}

// Devolver es el caso de uso de rechazo de la coordinación: la guía vuelve a
// borrador con un comentario obligatorio que verá el instructor.
func (servicio *ServicioGuias) Devolver(usuario dominio.Usuario, id, comentario string) (dominio.Guia, error) {
	if strings.TrimSpace(comentario) == "" {
		return dominio.Guia{}, ErrorValidacion{Msg: "el comentario de rechazo es obligatorio"}
	}
	comentario = strings.TrimSpace(comentario)
	return servicio.actualizarGuia(usuario, id, dominio.AccionDevolver, func(guia dominio.Guia) (dominio.Guia, error) {
		if msg := dominio.PuedeDevolver(guia); msg != "" {
			return dominio.Guia{}, ErrorRegla{Msg: msg}
		}
		guia.Estado = dominio.EstadoBorrador
		guia.Comentario = comentario
		return guia, nil
	})
}

// Publicar es el caso de uso del instructor: solo el dueño, solo desde una
// guía aprobada por la coordinación.
func (servicio *ServicioGuias) Publicar(usuario dominio.Usuario, id string) (dominio.Guia, error) {
	return servicio.actualizarGuia(usuario, id, dominio.AccionPublicar, func(guia dominio.Guia) (dominio.Guia, error) {
		if msg := dominio.PuedePublicar(usuario, guia); msg != "" {
			return dominio.Guia{}, ErrorRegla{Msg: msg}
		}
		guia.Estado = dominio.EstadoPublicada
		guia.Comentario = ""
		return guia, nil
	})
}

// Inhabilitar (o habilitar) es privilegio exclusivo del superadmin: la guía
// queda sin efecto para los demás usuarios.
func (servicio *ServicioGuias) Inhabilitar(usuario dominio.Usuario, id string, inhabilitada bool) (dominio.Guia, error) {
	accion := dominio.AccionInhabilitar
	if !inhabilitada {
		accion = dominio.AccionHabilitar
	}
	return servicio.actualizarGuia(usuario, id, accion, func(guia dominio.Guia) (dominio.Guia, error) {
		guia.Inhabilitada = inhabilitada
		return guia, nil
	})
}

// Eliminar la guía (privilegio del superadmin) y auditar el título realmente
// eliminado.
func (servicio *ServicioGuias) Eliminar(usuario dominio.Usuario, id string) (dominio.Guia, error) {
	eliminada, ok, err := servicio.guias.Eliminar(id)
	if err != nil {
		return dominio.Guia{}, err
	}
	if !ok {
		return dominio.Guia{}, ErrNoEncontrada
	}
	servicio.auditoria.Registrar(usuario.Usuario, dominio.AccionEliminar, eliminada.Titulo)
	return eliminada, nil
}

// Estadisticas calcula los conteos para el dashboard.
func (servicio *ServicioGuias) Estadisticas() Estadisticas {
	estadisticas := Estadisticas{PorEstado: map[string]int{}, PorPrograma: map[string]int{}}
	for _, guia := range servicio.guias.Listar() {
		estadisticas.Total++
		estadisticas.PorEstado[guia.Estado]++
		estadisticas.PorPrograma[guia.Programa]++
	}
	return estadisticas
}
