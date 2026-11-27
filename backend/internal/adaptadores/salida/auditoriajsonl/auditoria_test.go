package auditoriajsonl

import (
	"math"
	"os"
	"path/filepath"
	"testing"

	"sena-pedagogica/backend/internal/dominio"
)

func nuevaAuditoriaPrueba(t *testing.T) *Auditoria {
	t.Helper()
	return NewAuditoria(filepath.Join(t.TempDir(), "auditoria.jsonl"))
}

// registraSerie escribe cuatro eventos: dos de cmendoza y dos de jpalacios,
// en orden cronológico de escritura.
func registraSerie(t *testing.T, a *Auditoria) {
	t.Helper()
	a.Registrar("cmendoza", "login", "")
	a.Registrar("cmendoza", "crear", "Fundamentos de Programación")
	a.Registrar("jpalacios", "login", "")
	a.Registrar("jpalacios", "crear", "Programación Orientada a Objetos")
}

func TestConsultarDevuelveMasRecientesPrimero(t *testing.T) {
	a := nuevaAuditoriaPrueba(t)
	registraSerie(t, a)

	lista := a.Consultar(dominio.FiltroAuditoria{Limit: 50})
	if lista.Total != 4 {
		t.Fatalf("total: esperaba 4, got %d", lista.Total)
	}
	if lista.Page != 1 || lista.Limit != 50 || lista.TotalPaginas != 1 {
		t.Fatalf("metadatos: esperaba page=1 limit=50 totalPaginas=1, got page=%d limit=%d totalPaginas=%d",
			lista.Page, lista.Limit, lista.TotalPaginas)
	}
	// El orden de lectura es el inverso de la escritura: lo último escrito
	// aparece primero.
	esperado := []struct{ usuario, accion string }{
		{"jpalacios", "crear"},
		{"jpalacios", "login"},
		{"cmendoza", "crear"},
		{"cmendoza", "login"},
	}
	if len(lista.Registros) != len(esperado) {
		t.Fatalf("cantidad de registros: esperaba %d, got %d", len(esperado), len(lista.Registros))
	}
	for i, e := range esperado {
		reg := lista.Registros[i]
		if reg.Usuario != e.usuario || reg.Accion != e.accion {
			t.Fatalf("registro %d: esperaba %s/%s, got %s/%s", i, e.usuario, e.accion, reg.Usuario, reg.Accion)
		}
	}
}

func TestConsultarFiltraPorUsuarioYAccion(t *testing.T) {
	a := nuevaAuditoriaPrueba(t)
	registraSerie(t, a)

	casos := []struct {
		nombre          string
		filtro          dominio.FiltroAuditoria
		totalEsperado   int
		primerUsuario   string
		primerAccion    string
		primerDetalleEs string
	}{
		{
			nombre: "por usuario", filtro: dominio.FiltroAuditoria{Usuario: "cmendoza", Limit: 50},
			totalEsperado: 2, primerUsuario: "cmendoza", primerAccion: "crear", primerDetalleEs: "Fundamentos de Programación",
		},
		{
			nombre: "por usuario en mayúsculas", filtro: dominio.FiltroAuditoria{Usuario: "CMendoza", Limit: 50},
			totalEsperado: 2, primerUsuario: "cmendoza", primerAccion: "crear",
		},
		{
			nombre: "por acción", filtro: dominio.FiltroAuditoria{Accion: "crear", Limit: 50},
			totalEsperado: 2, primerUsuario: "jpalacios", primerAccion: "crear", primerDetalleEs: "Programación Orientada a Objetos",
		},
		{
			nombre: "por acción en mayúsculas", filtro: dominio.FiltroAuditoria{Accion: "CREAR", Limit: 50},
			totalEsperado: 2, primerUsuario: "jpalacios", primerAccion: "crear",
		},
		{
			nombre: "usuario y acción combinados", filtro: dominio.FiltroAuditoria{Usuario: "cmendoza", Accion: "crear", Limit: 50},
			totalEsperado: 1, primerUsuario: "cmendoza", primerAccion: "crear", primerDetalleEs: "Fundamentos de Programación",
		},
		{
			nombre: "usuario inexistente", filtro: dominio.FiltroAuditoria{Usuario: "nadie", Limit: 50},
			totalEsperado: 0,
		},
		{
			nombre: "acción inexistente", filtro: dominio.FiltroAuditoria{Accion: "eliminar", Limit: 50},
			totalEsperado: 0,
		},
	}
	for _, caso := range casos {
		t.Run(caso.nombre, func(t *testing.T) {
			lista := a.Consultar(caso.filtro)
			if lista.Total != caso.totalEsperado {
				t.Fatalf("total: esperaba %d, got %d", caso.totalEsperado, lista.Total)
			}
			if len(lista.Registros) != caso.totalEsperado {
				t.Fatalf("registros: esperaba %d, got %d", caso.totalEsperado, len(lista.Registros))
			}
			if caso.totalEsperado == 0 {
				return
			}
			reg := lista.Registros[0]
			if reg.Usuario != caso.primerUsuario || reg.Accion != caso.primerAccion {
				t.Fatalf("primero: esperaba %s/%s, got %s/%s", caso.primerUsuario, caso.primerAccion, reg.Usuario, reg.Accion)
			}
			if caso.primerDetalleEs != "" && reg.Detalle != caso.primerDetalleEs {
				t.Fatalf("detalle: esperaba %q, got %q", caso.primerDetalleEs, reg.Detalle)
			}
		})
	}
}

func TestConsultarPaginaVentanas(t *testing.T) {
	a := nuevaAuditoriaPrueba(t)
	registraSerie(t, a)
	a.Registrar("coordinador", "aprobar", "Programación Orientada a Objetos")

	// Cinco registros en orden cronológico: [cmendoza login, cmendoza crear,
	// jpalacios login, jpalacios crear, coordinador aprobar].
	if _, err := os.Stat(a.path); err != nil {
		t.Fatalf("el archivo de auditoría debería existir: %v", err)
	}

	paginas := []struct {
		page, limit, esperadas int
		primerAccion           string
	}{
		{page: 1, limit: 2, esperadas: 2, primerAccion: "aprobar"},
		{page: 2, limit: 2, esperadas: 2, primerAccion: "login"},
		{page: 3, limit: 2, esperadas: 1, primerAccion: "login"},
		{page: 4, limit: 2, esperadas: 0},
	}
	for _, p := range paginas {
		lista := a.Consultar(dominio.FiltroAuditoria{Page: p.page, Limit: p.limit})
		if len(lista.Registros) != p.esperadas {
			t.Fatalf("page=%d: esperaba %d registros, got %d", p.page, p.esperadas, len(lista.Registros))
		}
		if lista.Total != 5 || lista.TotalPaginas != 3 {
			t.Fatalf("page=%d: esperaba total=5 totalPaginas=3, got total=%d totalPaginas=%d",
				p.page, lista.Total, lista.TotalPaginas)
		}
		if lista.Page != p.page || lista.Limit != p.limit {
			t.Fatalf("page=%d: esperaba page=%d limit=%d, got page=%d limit=%d",
				p.page, p.page, p.limit, lista.Page, lista.Limit)
		}
		if p.esperadas > 0 && lista.Registros[0].Accion != p.primerAccion {
			t.Fatalf("page=%d: esperaba %s primero, got %s", p.page, p.primerAccion, lista.Registros[0].Accion)
		}
	}
}

func TestConsultarConLimitExtremoNoDividePorCero(t *testing.T) {
	a := nuevaAuditoriaPrueba(t)
	registraSerie(t, a)

	lista := a.Consultar(dominio.FiltroAuditoria{Limit: 0})
	if lista.Limit != 1 || lista.TotalPaginas != 4 {
		t.Fatalf("limit=0: esperaba limit=1 totalPaginas=4, got limit=%d totalPaginas=%d",
			lista.Limit, lista.TotalPaginas)
	}
	if len(lista.Registros) != 1 {
		t.Fatalf("limit=0: esperaba 1 registro, got %d", len(lista.Registros))
	}
}

// Un page absurdo (el máximo entero que el cliente puede mandar) no debe
// desbordar (page-1)*limit al calcular la ventana: regresión del pánico de
// índice detectado en la auditoría de antipatrones.
// Con SinSesion se excluyen los eventos de autenticación: la coordinación
// sigue el flujo de las guías y los eventos de sesión son la vista de
// seguridad del superadministrador.
func TestConsultarSinSesion(t *testing.T) {
	a := nuevaAuditoriaPrueba(t)
	registraSerie(t, a)
	a.Registrar("cmendoza", dominio.AccionLogin, "")
	a.Registrar("coordinador", dominio.AccionLoginFallido, "")

	lista := a.Consultar(dominio.FiltroAuditoria{Limit: 50, SinSesion: true})
	// La serie trae 2 logins y 2 acciones de guía; con SinSesion quedan las
	// de guía y la más reciente es el crear de jpalacios.
	if lista.Total != 2 || len(lista.Registros) != 2 {
		t.Fatalf("SinSesion: esperaba solo las 2 acciones de guías, got total=%d registros=%d",
			lista.Total, len(lista.Registros))
	}
	if lista.Registros[0].Accion != dominio.AccionCrear || lista.Registros[0].Usuario != "jpalacios" {
		t.Fatalf("SinSesion: esperaba crear de jpalacios primero, got %s/%s",
			lista.Registros[0].Usuario, lista.Registros[0].Accion)
	}
	for _, reg := range lista.Registros {
		if dominio.EsAccionDeSesion(reg.Accion) {
			t.Fatalf("SinSesion dejó pasar un evento de sesión: %q", reg.Accion)
		}
	}
	// Sin SinSesion (superadministrador) aparecen también los de sesión,
	// y el más reciente (login_fallido) va primero.
	completa := a.Consultar(dominio.FiltroAuditoria{Limit: 50})
	if completa.Total != 6 || completa.Registros[0].Accion != dominio.AccionLoginFallido {
		t.Fatalf("sin SinSesion: esperaba 6 registros con login_fallido primero, got total=%d primero=%s",
			completa.Total, completa.Registros[0].Accion)
	}
}

func TestConsultarConPageAbsurdoNoDesborda(t *testing.T) {
	a := nuevaAuditoriaPrueba(t)
	registraSerie(t, a)

	lista := a.Consultar(dominio.FiltroAuditoria{Page: math.MaxInt, Limit: 50})
	if lista.Total != 4 || lista.TotalPaginas != 1 || len(lista.Registros) != 0 {
		t.Fatalf("page=MaxInt: esperaba ventana vacía total=4 totalPaginas=1, got total=%d totalPaginas=%d registros=%d",
			lista.Total, lista.TotalPaginas, len(lista.Registros))
	}
	// Un limit absurdo tampoco desborda el cálculo del techo de páginas.
	lista = a.Consultar(dominio.FiltroAuditoria{Page: 1, Limit: math.MaxInt})
	if lista.Total != 4 || lista.TotalPaginas != 1 || len(lista.Registros) != 4 {
		t.Fatalf("limit=MaxInt: esperaba los 4 en página 1, got total=%d totalPaginas=%d registros=%d",
			lista.Total, lista.TotalPaginas, len(lista.Registros))
	}
}

func TestConsultarSinArchivoDevuelveListaVacia(t *testing.T) {
	a := nuevaAuditoriaPrueba(t) // nunca se escribe nada

	lista := a.Consultar(dominio.FiltroAuditoria{Limit: 10})
	if lista.Total != 0 || lista.TotalPaginas != 0 || len(lista.Registros) != 0 {
		t.Fatalf("sin archivo: esperaba vacío, got total=%d totalPaginas=%d registros=%d",
			lista.Total, lista.TotalPaginas, len(lista.Registros))
	}
	if lista.Registros == nil {
		t.Fatal("registros nil: el JSON serializaría null en lugar de []")
	}
}

func TestConsultarIgnoraLineasCorruptas(t *testing.T) {
	path := filepath.Join(t.TempDir(), "auditoria.jsonl")
	contenido := "esta línea no es JSON\n" +
		`{"fecha":"2026-11-27T10:00:00Z","usuario":"cmendoza","accion":"crear","detalle":"Título de prueba"}` + "\n"
	if err := os.WriteFile(path, []byte(contenido), 0o644); err != nil {
		t.Fatalf("preparar archivo: %v", err)
	}
	a := NewAuditoria(path)

	lista := a.Consultar(dominio.FiltroAuditoria{Limit: 50})
	if lista.Total != 1 || len(lista.Registros) != 1 {
		t.Fatalf("esperaba solo el registro válido (1), got total=%d registros=%d", lista.Total, len(lista.Registros))
	}
	if lista.Registros[0].Usuario != "cmendoza" || lista.Registros[0].Detalle != "Título de prueba" {
		t.Fatalf("registro válido alterado: %+v", lista.Registros[0])
	}
}
