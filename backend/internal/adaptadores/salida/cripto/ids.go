package cripto

import (
	"crypto/rand"
	"encoding/hex"
)

// GeneradorRand implementa puertos.GeneradorIDs con crypto/rand: 128 bits de
// entropía en lugar del nanosegundo Unix — sin riesgo de colisión ni de
// orden predecible.
type GeneradorRand struct{}

func NuevoGenerador() GeneradorRand {
	return GeneradorRand{}
}

// Nuevo genera un identificador único con el prefijo del dominio.
func (GeneradorRand) Nuevo() string {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		panic(err) // crypto/rand del sistema es la única vía; sin entropía no hay app
	}
	return "pg-" + hex.EncodeToString(b)
}
