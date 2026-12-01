package api

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"sena-pedagogica/backend/internal/aplicacion"
)

func TestErrorAlCrearSesionDevuelveErrorInterno(t *testing.T) {
	recorder := httptest.NewRecorder()
	responderErrorLogin(recorder, errors.Join(aplicacion.ErrCrearSesion, errors.New("fuente aleatoria no disponible")))

	if recorder.Code != http.StatusInternalServerError {
		t.Fatalf("esperaba HTTP 500 al fallar la creación de sesión, got %d", recorder.Code)
	}
	if recorder.Body.String() == "" {
		t.Fatal("la respuesta debe explicar que no se pudo iniciar la sesión")
	}
}
