package respaldo

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestCrearYRestaurarRespaldo(t *testing.T) {
	raiz := t.TempDir()
	fuentes := []Archivo{
		{Nombre: "paginas.json", Ruta: filepath.Join(raiz, "paginas.json")},
		{Nombre: "usuarios.json", Ruta: filepath.Join(raiz, "usuarios.json")},
		{Nombre: "auditoria.jsonl", Ruta: filepath.Join(raiz, "auditoria.jsonl"), Opcional: true},
	}
	originales := map[string]string{
		"paginas.json":    `{"version":1}`,
		"usuarios.json":   `[{"usuario":"admin"}]`,
		"auditoria.jsonl": `{"accion":"crear"}`,
	}
	for nombre, contenido := range originales {
		if err := os.WriteFile(filepath.Join(raiz, nombre), []byte(contenido), 0o600); err != nil {
			t.Fatalf("crear fuente %s: %v", nombre, err)
		}
	}

	backup, err := Crear(filepath.Join(raiz, "backups"), fuentes)
	if err != nil {
		t.Fatalf("crear respaldo: %v", err)
	}
	if _, err := os.Stat(filepath.Join(backup, "manifest.json")); err != nil {
		t.Fatalf("falta manifest.json: %v", err)
	}

	for _, archivo := range fuentes {
		if err := os.WriteFile(archivo.Ruta, []byte("datos alterados"), 0o600); err != nil {
			t.Fatalf("alterar %s: %v", archivo.Nombre, err)
		}
	}
	pre, err := Restaurar(backup, fuentes)
	if err != nil {
		t.Fatalf("restaurar: %v", err)
	}
	if pre == "" {
		t.Fatal("esperaba una copia previa a la restauración")
	}
	for nombre, esperado := range originales {
		data, err := os.ReadFile(filepath.Join(raiz, nombre))
		if err != nil {
			t.Fatalf("leer restaurado %s: %v", nombre, err)
		}
		if string(data) != esperado {
			t.Fatalf("contenido restaurado de %s incorrecto: %q", nombre, data)
		}
	}
}

func TestRestaurarRechazaRespaldoAlterado(t *testing.T) {
	raiz := t.TempDir()
	origen := filepath.Join(raiz, "paginas.json")
	if err := os.WriteFile(origen, []byte("original"), 0o600); err != nil {
		t.Fatal(err)
	}
	backup, err := Crear(filepath.Join(raiz, "backups"), []Archivo{{Nombre: "paginas.json", Ruta: origen}})
	if err != nil {
		t.Fatalf("crear respaldo: %v", err)
	}
	if err := os.WriteFile(filepath.Join(backup, "paginas.json"), []byte("alterado"), 0o600); err != nil {
		t.Fatal(err)
	}
	_, err = Restaurar(backup, []Archivo{{Nombre: "paginas.json", Ruta: origen}})
	if err == nil || !strings.Contains(err.Error(), "hash o tamaño no coincide") {
		t.Fatalf("esperaba rechazo por hash, got %v", err)
	}
	data, err := os.ReadFile(origen)
	if err != nil {
		t.Fatal(err)
	}
	if string(data) != "original" {
		t.Fatalf("el archivo destino no debía tocarse: %q", data)
	}
}

func TestPurgarConservaLosMasRecientes(t *testing.T) {
	raiz := t.TempDir()
	for _, nombre := range []string{"sena-1", "sena-2", "sena-3"} {
		if err := os.Mkdir(filepath.Join(raiz, nombre), 0o700); err != nil {
			t.Fatal(err)
		}
	}
	if err := os.WriteFile(filepath.Join(raiz, "no-tocar.txt"), []byte("x"), 0o600); err != nil {
		t.Fatal(err)
	}

	eliminados, err := Purgar(raiz, 2)
	if err != nil {
		t.Fatalf("purgar: %v", err)
	}
	if eliminados != 1 {
		t.Fatalf("esperaba eliminar un respaldo, got %d", eliminados)
	}
	if _, err := os.Stat(filepath.Join(raiz, "no-tocar.txt")); err != nil {
		t.Fatalf("no debía eliminar archivos ajenos: %v", err)
	}
}
