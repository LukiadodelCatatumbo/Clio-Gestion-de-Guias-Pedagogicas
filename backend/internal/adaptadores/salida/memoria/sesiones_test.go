package memoria

import (
	"errors"
	"strings"
	"testing"
)

type fuenteConFallo struct{}

func (fuenteConFallo) Read([]byte) (int, error) {
	return 0, errors.New("fuente aleatoria no disponible")
}

func TestCrearSesionPropagaErrorDeEntropia(t *testing.T) {
	sesiones := NewSesiones()
	sesiones.fuenteAleatoria = fuenteConFallo{}

	token, err := sesiones.Crear("instructor")
	if err == nil {
		t.Fatal("esperaba error al no poder leer entropía")
	}
	if token != "" {
		t.Fatalf("no debe emitirse token si falla la entropía: %q", token)
	}
	if !strings.Contains(err.Error(), "fuente aleatoria no disponible") {
		t.Fatalf("el error original no fue propagado: %v", err)
	}
	if len(sesiones.sesionesActivas) != 0 {
		t.Fatal("no debe registrarse sesión cuando falla la entropía")
	}
}
