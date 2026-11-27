package bcryptseguro

import "golang.org/x/crypto/bcrypt"

type HasherBcrypt struct {
	costo int
}

func NewHasherBcrypt(costo int) *HasherBcrypt {
	return &HasherBcrypt{costo: costo}
}

func (h *HasherBcrypt) Hash(clave string) string {
	hash, err := bcrypt.GenerateFromPassword([]byte(clave), h.costo)
	if err != nil {
		panic(err)
	}
	return string(hash)
}

func (h *HasherBcrypt) Verificar(hash, clave string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(clave)) == nil
}
