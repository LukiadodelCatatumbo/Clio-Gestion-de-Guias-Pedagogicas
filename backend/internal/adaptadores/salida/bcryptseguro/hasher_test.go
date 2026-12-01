package bcryptseguro

import (
	"strings"
	"testing"
)

func TestHashDevuelveErrorParaClaveMayorAlLimiteBcrypt(t *testing.T) {
	_, err := NewHasherBcrypt(4).Hash(strings.Repeat("x", 73))
	if err == nil {
		t.Fatal("esperaba error para una clave mayor al límite bcrypt de 72 bytes")
	}
}
