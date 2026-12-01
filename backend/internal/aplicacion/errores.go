package aplicacion

import (
	"errors"
	"fmt"
)

// Errores de negocio que el adaptador de entrada (HTTP) traduce a códigos de
// estado. Los mensajes son exactamente los que siempre respondió la API.

// ErrorRegla es una regla de negocio violada (→ HTTP 403 con su mensaje).
type ErrorRegla struct{ Msg string }

func (e ErrorRegla) Error() string { return e.Msg }

// ErrorValidacion es un cuerpo o parámetro inválido (→ HTTP 400).
type ErrorValidacion struct{ Msg string }

func (e ErrorValidacion) Error() string { return e.Msg }

// ErrNoEncontrada: la guía solicitada no existe (→ HTTP 404).
var ErrNoEncontrada = errors.New("página no encontrada")

// ErrCredencialesInvalidas: login fallido (→ HTTP 401).
var ErrCredencialesInvalidas = errors.New("usuario o contraseña incorrectos")

// ErrCrearSesion identifica un fallo interno al crear un token de acceso.
var ErrCrearSesion = errors.New("no se pudo crear la sesión")

// ErrorPeticiones: demasiadas peticiones de login desde la IP (→ HTTP 429).
type ErrorPeticiones struct{ Espera int }

func (e ErrorPeticiones) Error() string {
	return fmt.Sprintf("demasiadas peticiones de inicio de sesión desde esta dirección; espera %d segundos", e.Espera)
}

// ErrorCuentaBloqueada: cuenta bloqueada por intentos fallidos (→ HTTP 429).
type ErrorCuentaBloqueada struct{ Espera int }

func (e ErrorCuentaBloqueada) Error() string {
	return fmt.Sprintf("cuenta bloqueada temporalmente por intentos fallidos; espera %d segundos", e.Espera)
}
