package almacenjson

import (
	"errors"
	"path/filepath"
	"testing"

	"sena-pedagogica/backend/internal/adaptadores/salida/bcryptseguro"
)

type hasherConFallo struct{}

func (hasherConFallo) Hash(string) (string, error) {
	return "", errors.New("hash no disponible")
}

func (hasherConFallo) Verificar(string, string) bool { return false }

func TestRepoCuentasNoSiembraDemoFueraDelModoDemo(t *testing.T) {
	path := filepath.Join(t.TempDir(), "usuarios.json")
	hasher := bcryptseguro.NewHasherBcrypt(4)

	if _, err := NewRepoCuentasConOpciones(path, hasher, false); err == nil {
		t.Fatal("esperaba error cuando no existe el archivo de cuentas y el modo demo está desactivado")
	}

	repo, err := NewRepoCuentasConOpciones(path, hasher, true)
	if err != nil {
		t.Fatalf("el modo demo debería crear las cuentas: %v", err)
	}
	if len(repo.Lista()) != 10 {
		t.Fatalf("esperaba 10 cuentas demo, got %d", len(repo.Lista()))
	}
	if !repo.TieneClaveDemo() {
		t.Fatal("esperaba detectar la clave demo en las cuentas sembradas")
	}

	hash, err := hasher.Hash("una-clave-individual-larga")
	if err != nil {
		t.Fatalf("hash de clave: %v", err)
	}
	if err := repo.CambiarClave("cmendoza", hash); err != nil {
		t.Fatalf("cambiar clave: %v", err)
	}
	if !repo.TieneClaveDemo() {
		t.Fatal("las demás cuentas demo todavía deben ser detectadas")
	}
}

func TestRepoCuentasPropagaErrorAlSembrarDemo(t *testing.T) {
	path := filepath.Join(t.TempDir(), "usuarios.json")
	_, err := NewRepoCuentasConOpciones(path, hasherConFallo{}, true)
	if err == nil {
		t.Fatal("esperaba que el error del hasher impidiera sembrar cuentas")
	}
}
