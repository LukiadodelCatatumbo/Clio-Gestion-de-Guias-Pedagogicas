package almacenjson

import (
	"encoding/json"
	"os"
	"path/filepath"
)

// guardarJSON serializa v con sangría de 2 espacios y lo persiste de forma
// atómica con permisos 0644. Es la salida común de todos los repositorios
// del paquete.
func guardarJSON(path string, v any) error {
	data, err := json.MarshalIndent(v, "", "  ")
	if err != nil {
		return err
	}
	return escrituraAtomica(path, data, 0o644)
}

// escrituraAtomica guarda data en path sin que un corte a mitad de escritura
// deje el archivo corrupto: escribe a un temporal en el mismo directorio,
// fuerza el sync a disco y lo renueva con rename (operación atómica en POSIX).
// La sincronización del directorio es mejor esfuerzo: garantiza el nombre en
// ext4/xfs, no en todos los sistemas de archivos.
func escrituraAtomica(path string, data []byte, perm os.FileMode) error {
	dir := filepath.Dir(path)
	tmp, err := os.CreateTemp(dir, "."+filepath.Base(path)+".tmp-*")
	if err != nil {
		return err
	}
	nombreTmp := tmp.Name()
	if _, err = tmp.Write(data); err == nil {
		if err = tmp.Chmod(perm); err == nil {
			err = tmp.Sync()
		}
	}
	if cerrado := tmp.Close(); err == nil {
		err = cerrado
	}
	if err != nil {
		os.Remove(nombreTmp)
		return err
	}
	if err = os.Rename(nombreTmp, path); err != nil {
		os.Remove(nombreTmp)
		return err
	}
	if d, err := os.Open(dir); err == nil {
		_ = d.Sync()
		_ = d.Close()
	}
	return nil
}
