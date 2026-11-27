package almacenjson

import (
	"path/filepath"
	"testing"

	"sena-pedagogica/backend/internal/adaptadores/salida/bcryptseguro"
)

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

	if err := repo.CambiarClave("cmendoza", hasher.Hash("una-clave-individual-larga")); err != nil {
		t.Fatalf("cambiar clave: %v", err)
	}
	if !repo.TieneClaveDemo() {
		t.Fatal("las demás cuentas demo todavía deben ser detectadas")
	}
}
