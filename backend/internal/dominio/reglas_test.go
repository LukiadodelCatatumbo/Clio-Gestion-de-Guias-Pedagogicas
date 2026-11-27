package dominio

import (
	"reflect"
	"testing"
)

func instructor(UsuarioID string) Usuario {
	return Usuario{Usuario: UsuarioID, Nombre: "Instructor " + UsuarioID, Rol: RolInstructor}
}

// La matriz de permisos define en un solo lugar qué puede hacer cada rol.
func TestMatrizPermisosDominio(t *testing.T) {
	casos := []struct {
		rol    string
		accion string
		espera bool
	}{
		{RolCoordinador, AccionAprobar, true},
		{RolCoordinador, AccionAuditoria, true},
		{RolCoordinador, AccionCrear, false},
		{RolCoordinador, AccionEditar, false},
		{RolCoordinador, AccionEliminar, false},
		{RolCoordinador, AccionPublicar, false},
		{RolInstructor, AccionCrear, true},
		{RolInstructor, AccionEditar, true},
		{RolInstructor, AccionPublicar, true},
		{RolInstructor, AccionEliminar, false},
		{RolInstructor, AccionInhabilitar, false},
		{RolInstructor, AccionAprobar, false},
		{RolSuperadmin, AccionInhabilitar, true},
		{RolSuperadmin, AccionEliminar, true},
		{RolSuperadmin, AccionAuditoria, true},
		{RolSuperadmin, AccionCrear, false},
		{RolSuperadmin, AccionEditar, false},
		{RolSuperadmin, AccionPublicar, false},
	}
	for _, c := range casos {
		if got := TienePermiso(c.rol, c.accion); got != c.espera {
			t.Errorf("%s puede %v: esperaba %v, got %v", c.rol, c.accion, c.espera, got)
		}
	}
	// PermisosDe devuelve la fila completa para que el frontend pinte botones.
	if !reflect.DeepEqual(PermisosDe(RolInstructor), map[string]bool{AccionCrear: true, AccionEditar: true, AccionPublicar: true}) {
		t.Fatalf("fila del instructor incorrecta: %v", PermisosDe(RolInstructor))
	}
}

// El instructor solo crea guías a su propio nombre de usuario.
func TestValidarCreacionDominio(t *testing.T) {
	carlos := instructor("cmendoza")
	if msg := ValidarCreacion(carlos, Guia{Autor: "cmendoza"}); msg != "" {
		t.Fatalf("crear a su nombre debe pasar, got %q", msg)
	}
	if msg := ValidarCreacion(carlos, Guia{Autor: "arestrepo"}); msg != "solo puedes crear guías a tu nombre" {
		t.Fatalf("mensaje de creación ajena incorrecto: %q", msg)
	}
	// La coordinación no usa esta regla (no tiene permiso de crear; el
	// middleware la bloquea antes).
	if msg := ValidarCreacion(Usuario{Rol: RolCoordinador}, Guia{Autor: "cualquiera"}); msg != "" {
		t.Fatalf("la regla no aplica a coordinador: %q", msg)
	}
}

// Las transiciones de edición: solo el dueño, sin publicadas ni aprobadas,
// sin reasignar autor y sin saltarse el flujo por edición.
func TestValidarEdicionDominio(t *testing.T) {
	carlos := instructor("cmendoza")
	borradorPropio := Guia{Autor: "cmendoza", Estado: EstadoBorrador}
	revisionPropia := Guia{Autor: "cmendoza", Estado: EstadoRevision}
	cambio := Guia{Titulo: "cambiada", Autor: "cmendoza", Estado: EstadoBorrador}

	if msg := ValidarEdicion(carlos, borradorPropio, cambio); msg != "" {
		t.Fatalf("editar borrador propio debe pasar, got %q", msg)
	}
	if msg := ValidarEdicion(carlos, revisionPropia, cambio); msg != "" {
		t.Fatalf("editar revisión propia debe pasar, got %q", msg)
	}
	if msg := ValidarEdicion(carlos, Guia{Autor: "jpalacios", Estado: EstadoBorrador}, cambio); msg != "solo puedes editar tus propias guías" {
		t.Fatalf("mensaje de propiedad incorrecto: %q", msg)
	}
	if msg := ValidarEdicion(carlos, Guia{Autor: "cmendoza", Estado: EstadoPublicada}, cambio); msg != "una guía publicada no se puede modificar; pide a la coordinación que la devuelva" {
		t.Fatalf("mensaje de publicada incorrecto: %q", msg)
	}
	if msg := ValidarEdicion(carlos, Guia{Autor: "cmendoza", Estado: EstadoAprobada}, cambio); msg != "la guía ya fue aprobada: puedes publicarla o pedir a la coordinación que la devuelva" {
		t.Fatalf("mensaje de aprobada incorrecto: %q", msg)
	}
	if msg := ValidarEdicion(carlos, Guia{Autor: "cmendoza", Estado: EstadoBorrador, Inhabilitada: true}, cambio); msg != "la guía está inhabilitada por el superadministrador" {
		t.Fatalf("mensaje de inhabilitada incorrecto: %q", msg)
	}
	if msg := ValidarEdicion(carlos, borradorPropio, Guia{Autor: "arestrepo", Estado: EstadoBorrador}); msg != "no puedes cambiar el responsable de la guía" {
		t.Fatalf("mensaje de reasignación incorrecto: %q", msg)
	}
	if msg := ValidarEdicion(carlos, borradorPropio, Guia{Autor: "cmendoza", Estado: EstadoAprobada}); msg != "la aprobación la realiza la coordinación académica" {
		t.Fatalf("mensaje de aprobación por edición incorrecto: %q", msg)
	}
	if msg := ValidarEdicion(carlos, borradorPropio, Guia{Autor: "cmendoza", Estado: EstadoPublicada}); msg != "solo puedes publicar guías tuyas aprobadas por la coordinación" {
		t.Fatalf("mensaje de publicación por edición incorrecto: %q", msg)
	}
}

// Reglas de los endpoints de revisión: aprobar solo revisión; devolver solo
// lo que no está en borrador; publicar solo el dueño de una aprobada.
func TestReglasFlujoRevision(t *testing.T) {
	enRevision := Guia{Autor: "jpalacios", Estado: EstadoRevision}
	aprobada := Guia{Autor: "jpalacios", Estado: EstadoAprobada}
	borrador := Guia{Autor: "jpalacios", Estado: EstadoBorrador}
	publicada := Guia{Autor: "jpalacios", Estado: EstadoPublicada}

	if msg := PuedeAprobar(enRevision); msg != "" {
		t.Fatalf("aprobar revisión debe pasar, got %q", msg)
	}
	for _, g := range []Guia{borrador, aprobada, publicada} {
		if msg := PuedeAprobar(g); msg != "solo se pueden aprobar guías enviadas a revisión" {
			t.Fatalf("aprobar estado %s: mensaje incorrecto %q", g.Estado, msg)
		}
	}

	for _, g := range []Guia{enRevision, aprobada, publicada} {
		if msg := PuedeDevolver(g); msg != "" {
			t.Fatalf("devolver estado %s debe pasar, got %q", g.Estado, msg)
		}
	}
	if msg := PuedeDevolver(borrador); msg != "la guía ya está en borrador con el instructor" {
		t.Fatalf("devolver borrador: mensaje incorrecto %q", msg)
	}

	jorge := instructor("jpalacios")
	carlos := instructor("cmendoza")
	if msg := PuedePublicar(jorge, aprobada); msg != "" {
		t.Fatalf("dueño publica aprobada debe pasar, got %q", msg)
	}
	if msg := PuedePublicar(carlos, aprobada); msg != "solo puedes publicar tus propias guías" {
		t.Fatalf("publicar ajena: mensaje incorrecto %q", msg)
	}
	if msg := PuedePublicar(jorge, enRevision); msg != "solo se pueden publicar guías aprobadas por la coordinación" {
		t.Fatalf("publicar sin aprobación: mensaje incorrecto %q", msg)
	}
	if msg := PuedePublicar(jorge, borrador); msg != "solo se pueden publicar guías aprobadas por la coordinación" {
		t.Fatalf("publicar borrador: mensaje incorrecto %q", msg)
	}
}

// Las invariantes de serialización: listas nunca nil y etiquetas sin vacías.
func TestNormalizarGuia(t *testing.T) {
	g := Guia{}
	g.Normalizar()
	if g.Etiquetas == nil || g.Momentos == nil {
		t.Fatalf("etiquetas y momentos deben ser [] no nil: %+v", g)
	}
	g = Guia{Etiquetas: []string{"go", "", "  ", " web "}}
	g.Normalizar()
	if !reflect.DeepEqual(g.Etiquetas, []string{"go", "web"}) {
		t.Fatalf("etiquetas deben recortarse y sin vacías: %v", g.Etiquetas)
	}
}
