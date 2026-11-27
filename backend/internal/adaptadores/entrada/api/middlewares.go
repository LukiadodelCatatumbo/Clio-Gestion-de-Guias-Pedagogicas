package api

import (
	"net/http"

	"sena-pedagogica/backend/internal/dominio"
	"sena-pedagogica/backend/internal/puertos"
)

// handlerConUsuario es el next de los middlewares de autenticación: recibe
// el Usuario ya resuelto a partir del token de sesión.
type handlerConUsuario func(http.ResponseWriter, *http.Request, dominio.Usuario)

// exigeSesion exige sesión válida (Authorization: Bearer <token>) y entrega
// el Usuario al handler; en caso contrario escribe el error 401 y corta.
func exigeSesion(sesiones puertos.RepositorioSesiones, cuentas puertos.RepositorioCuentas, next handlerConUsuario) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		token := tokenDe(r)
		if token == "" {
			writeError(w, http.StatusUnauthorized, "debes iniciar sesión")
			return
		}
		usuarioID, ok := sesiones.Buscar(token)
		if !ok {
			writeError(w, http.StatusUnauthorized, "sesión expirada, inicia sesión de nuevo")
			return
		}
		if usuario, encontrado := cuentas.PorUsuario(usuarioID); encontrado {
			next(w, r, usuario)
			return
		}
		writeError(w, http.StatusUnauthorized, "sesión inválida")
	}
}

// exigePermiso = exigeSesion + matriz de permisos: si el rol del usuario no
// tiene la acción, responde 403 con el mensaje de la ruta y corta.
func exigePermiso(sesiones puertos.RepositorioSesiones, cuentas puertos.RepositorioCuentas, accion, msgProhibido string, next handlerConUsuario) http.HandlerFunc {
	return exigeSesion(sesiones, cuentas, func(w http.ResponseWriter, r *http.Request, usuario dominio.Usuario) {
		if !dominio.TienePermiso(usuario.Rol, accion) {
			writeError(w, http.StatusForbidden, msgProhibido)
			return
		}
		next(w, r, usuario)
	})
}
