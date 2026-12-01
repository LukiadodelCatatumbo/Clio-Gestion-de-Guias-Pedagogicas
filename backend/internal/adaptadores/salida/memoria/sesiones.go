package memoria

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"io"
	"sync"
	"time"
)

// ttlSesion es el tiempo de vida de un token de sesión. Cada petición
// autenticada lo renueva (renovación deslizante).
const ttlSesion = 8 * time.Hour

// Sesiones implementa puertos.RepositorioSesiones guardando los tokens
// activos en memoria con expiración.
type Sesiones struct {
	mu              sync.Mutex
	ttl             time.Duration
	sesionesActivas map[string]sesion
	fuenteAleatoria io.Reader
}

type sesion struct {
	usuario    string
	expiracion time.Time
}

func NewSesiones() *Sesiones {
	return NewSesionesConTTL(ttlSesion)
}

// NewSesionesConTTL permite sesiones de vida corta (para tests).
func NewSesionesConTTL(ttl time.Duration) *Sesiones {
	return &Sesiones{ttl: ttl, sesionesActivas: map[string]sesion{}, fuenteAleatoria: rand.Reader}
}

// TTL devuelve la vida de las sesiones (el login la expone como expiraEn).
func (sesiones *Sesiones) TTL() time.Duration {
	return sesiones.ttl
}

// Crear registra una sesión para el usuario y devuelve el token.
func (sesiones *Sesiones) Crear(usuario string) (string, error) {
	sesiones.mu.Lock()
	defer sesiones.mu.Unlock()
	b := make([]byte, 16)
	fuente := sesiones.fuenteAleatoria
	if fuente == nil {
		fuente = rand.Reader
	}
	if _, err := io.ReadFull(fuente, b); err != nil {
		return "", fmt.Errorf("generar token de sesión: %w", err)
	}
	token := hex.EncodeToString(b)
	sesiones.sesionesActivas[token] = sesion{usuario: usuario, expiracion: time.Now().Add(sesiones.ttl)}
	return token, nil
}

// Buscar devuelve el usuario del token si la sesión está vigente y renueva
// su expiración (deslizante); si ya expiró, la elimina y falla.
func (sesiones *Sesiones) Buscar(token string) (string, bool) {
	sesiones.mu.Lock()
	defer sesiones.mu.Unlock()
	sesionActual, encontrada := sesiones.sesionesActivas[token]
	if !encontrada {
		return "", false
	}
	if time.Now().After(sesionActual.expiracion) {
		delete(sesiones.sesionesActivas, token)
		return "", false
	}
	sesionActual.expiracion = time.Now().Add(sesiones.ttl)
	sesiones.sesionesActivas[token] = sesionActual
	return sesionActual.usuario, true
}

// Eliminar revoca el token (logout).
func (sesiones *Sesiones) Eliminar(token string) {
	sesiones.mu.Lock()
	defer sesiones.mu.Unlock()
	delete(sesiones.sesionesActivas, token)
}

// Limpieza elimina las sesiones expiradas y devuelve cuántas; la llama el
// ticker de main.

func (sesiones *Sesiones) Limpieza() int {
	sesiones.mu.Lock()
	defer sesiones.mu.Unlock()
	eliminadas := 0
	for token, sesionActual := range sesiones.sesionesActivas {
		if time.Now().After(sesionActual.expiracion) {
			delete(sesiones.sesionesActivas, token)
			eliminadas++
		}
	}
	return eliminadas
}
