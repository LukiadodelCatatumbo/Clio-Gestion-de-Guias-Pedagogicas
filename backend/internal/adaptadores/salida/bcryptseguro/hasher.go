package bcryptseguro

import "golang.org/x/crypto/bcrypt"

type HasherBcrypt struct {
	costo int
}

func NewHasherBcrypt(costo int) *HasherBcrypt {
	return &HasherBcrypt{costo: costo}
}

func (h *HasherBcrypt) Hash(clave string) (string, error) {
	hash, err := bcrypt.GenerateFromPassword([]byte(clave), h.costo)
	if err != nil {
		return "", err
	}
	return string(hash), nil
}

func (h *HasherBcrypt) Verificar(hash, clave string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(clave)) == nil
}
