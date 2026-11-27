package api

import (
	"encoding/json"
	"errors"
	"net/http"

	"sena-pedagogica/backend/internal/aplicacion"
	"sena-pedagogica/backend/internal/dominio"
	"sena-pedagogica/backend/internal/puertos"
)

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

// GuiaVista es la guía tal como sale por la API: autor guarda el usuario
// (identidad estable con la que se comparan las reglas) y autorNombre añade
// el nombre legible resuelto desde las cuentas para mostrar en la interfaz.
type GuiaVista struct {
	dominio.Guia
	AutorNombre string `json:"autorNombre"`
}

func vista(cuentas puertos.RepositorioCuentas, guia dominio.Guia) GuiaVista {
	return GuiaVista{Guia: guia, AutorNombre: cuentas.NombreAutor(guia.Autor)}
}

// usuarioRespuesta serializa la cuenta junto con su fila de la matriz de
// permisos, de modo que el frontend gobierne sus botones con las mismas
// reglas que aplica el servidor (login y /api/me).
func usuarioRespuesta(usuario dominio.Usuario) map[string]any {
	return map[string]any{
		"usuario":  usuario.Usuario,
		"nombre":   usuario.Nombre,
		"rol":      usuario.Rol,
		"permisos": dominio.PermisosDe(usuario.Rol),
	}
}

// responderError traduce un error de aplicación a la respuesta HTTP: regla de
// negocio → 403, validación → 400, no encontrada → 404; cualquier otro error
// → 500 con el mensaje interno de la ruta. Siempre escribe algo.
func responderError(w http.ResponseWriter, err error, msgInterno string) {
	var regla aplicacion.ErrorRegla
	if errors.As(err, &regla) {
		writeError(w, http.StatusForbidden, regla.Msg)
		return
	}
	var validacion aplicacion.ErrorValidacion
	if errors.As(err, &validacion) {
		writeError(w, http.StatusBadRequest, validacion.Msg)
		return
	}
	if errors.Is(err, aplicacion.ErrNoEncontrada) {
		writeError(w, http.StatusNotFound, aplicacion.ErrNoEncontrada.Error())
		return
	}
	writeError(w, http.StatusInternalServerError, msgInterno)
}
