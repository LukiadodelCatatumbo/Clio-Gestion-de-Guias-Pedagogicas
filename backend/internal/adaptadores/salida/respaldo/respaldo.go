// Package respaldo contiene operaciones administrativas de copia y
// restauración de los archivos persistentes de la aplicación.
package respaldo

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"sort"
	"time"
)

// Archivo identifica un archivo persistente que puede respaldarse.
type Archivo struct {
	Nombre   string
	Ruta     string
	Opcional bool
}

// EntradaManifiesto permite verificar la integridad de cada archivo respaldado.
type EntradaManifiesto struct {
	Nombre string `json:"nombre"`
	Bytes  int64  `json:"bytes"`
	SHA256 string `json:"sha256"`
}

// Manifiesto describe un respaldo completo y verificable.
type Manifiesto struct {
	Version  int                 `json:"version"`
	CreadoEn string              `json:"creadoEn"`
	Archivos []EntradaManifiesto `json:"archivos"`
}

// Crear genera un directorio nuevo dentro de destinoRaiz. Nunca sobrescribe
// un respaldo existente. Los archivos se copian con permisos restrictivos y
// el manifiesto incluye su hash SHA-256.
func Crear(destinoRaiz string, archivos []Archivo) (string, error) {
	if err := os.MkdirAll(destinoRaiz, 0o700); err != nil {
		return "", fmt.Errorf("crear raíz de respaldos: %w", err)
	}
	nombre := "sena-" + time.Now().UTC().Format("20060102T150405.000000000Z")
	destino := filepath.Join(destinoRaiz, nombre)
	if err := os.Mkdir(destino, 0o700); err != nil {
		return "", fmt.Errorf("crear directorio de respaldo: %w", err)
	}

	manifiesto := Manifiesto{Version: 1, CreadoEn: time.Now().UTC().Format(time.RFC3339Nano), Archivos: []EntradaManifiesto{}}
	for _, archivo := range archivos {
		entrada, existe, err := copiarConHash(archivo.Ruta, filepath.Join(destino, archivo.Nombre), archivo.Opcional)
		if err != nil {
			return "", fmt.Errorf("respaldar %s: %w", archivo.Ruta, err)
		}
		if existe {
			manifiesto.Archivos = append(manifiesto.Archivos, entrada)
		}
	}
	if len(manifiesto.Archivos) == 0 {
		return "", fmt.Errorf("no se encontró ningún archivo para respaldar")
	}
	data, err := json.MarshalIndent(manifiesto, "", "  ")
	if err != nil {
		return "", fmt.Errorf("serializar manifiesto: %w", err)
	}
	if err := escribirAtomico(filepath.Join(destino, "manifest.json"), data, 0o600); err != nil {
		return "", fmt.Errorf("guardar manifiesto: %w", err)
	}
	return destino, nil
}

// Restaurar verifica el manifiesto, crea un respaldo previo de los destinos y
// luego reemplaza atómicamente los archivos reconocidos. Devuelve la ruta del
// respaldo previo para permitir volver atrás si fuera necesario.
func Restaurar(origen string, archivos []Archivo) (string, error) {
	data, err := os.ReadFile(filepath.Join(origen, "manifest.json"))
	if err != nil {
		return "", fmt.Errorf("leer manifiesto: %w", err)
	}
	var manifiesto Manifiesto
	if err := json.Unmarshal(data, &manifiesto); err != nil {
		return "", fmt.Errorf("manifiesto inválido: %w", err)
	}
	if manifiesto.Version != 1 {
		return "", fmt.Errorf("versión de respaldo no soportada: %d", manifiesto.Version)
	}

	porNombre := map[string]Archivo{}
	for _, archivo := range archivos {
		porNombre[archivo.Nombre] = archivo
	}
	for _, entrada := range manifiesto.Archivos {
		if _, ok := porNombre[entrada.Nombre]; !ok || filepath.Base(entrada.Nombre) != entrada.Nombre {
			return "", fmt.Errorf("archivo no permitido en el manifiesto: %q", entrada.Nombre)
		}
		verificacion := filepath.Join(os.TempDir(), ".sena-verificacion-"+entrada.Nombre)
		actual, _, err := copiarConHash(filepath.Join(origen, entrada.Nombre), verificacion, false)
		_ = os.Remove(verificacion)
		if err != nil {
			return "", fmt.Errorf("verificar %s: %w", entrada.Nombre, err)
		}
		if actual.Bytes != entrada.Bytes || actual.SHA256 != entrada.SHA256 {
			return "", fmt.Errorf("verificar %s: hash o tamaño no coincide", entrada.Nombre)
		}
	}

	pre, err := Crear(filepath.Dir(origen), archivos)
	if err != nil {
		return "", fmt.Errorf("crear respaldo previo a restauración: %w", err)
	}
	for _, entrada := range manifiesto.Archivos {
		archivo := porNombre[entrada.Nombre]
		if err := copiarVerificado(filepath.Join(origen, entrada.Nombre), archivo.Ruta, entrada); err != nil {
			return "", fmt.Errorf("restaurar %s: %w", entrada.Nombre, err)
		}
	}
	return pre, nil
}

// Purgar conserva los `mantener` respaldos más recientes dentro de una raíz.
// Solo considera directorios creados por Crear (prefijo sena-) y nunca toca
// otros archivos o directorios de la raíz.
func Purgar(raiz string, mantener int) (int, error) {
	if mantener < 1 {
		return 0, nil
	}
	entradas, err := os.ReadDir(raiz)
	if err != nil {
		return 0, err
	}
	type respaldoDir struct {
		nombre string
		fecha  time.Time
	}
	var respaldos []respaldoDir
	for _, entrada := range entradas {
		if !entrada.IsDir() || len(entrada.Name()) < len("sena-") || entrada.Name()[:len("sena-")] != "sena-" {
			continue
		}
		info, err := entrada.Info()
		if err != nil {
			return 0, err
		}
		respaldos = append(respaldos, respaldoDir{nombre: entrada.Name(), fecha: info.ModTime()})
	}
	sort.Slice(respaldos, func(i, j int) bool {
		if respaldos[i].fecha.Equal(respaldos[j].fecha) {
			return respaldos[i].nombre > respaldos[j].nombre
		}
		return respaldos[i].fecha.After(respaldos[j].fecha)
	})
	eliminados := 0
	for _, antiguo := range respaldos[mantener:] {
		if err := os.RemoveAll(filepath.Join(raiz, antiguo.nombre)); err != nil {
			return eliminados, err
		}
		eliminados++
	}
	return eliminados, nil
}

func copiarConHash(origen, destino string, opcional bool) (EntradaManifiesto, bool, error) {
	f, err := os.Open(origen)
	if err != nil {
		if opcional && os.IsNotExist(err) {
			return EntradaManifiesto{}, false, nil
		}
		return EntradaManifiesto{}, false, err
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil {
		return EntradaManifiesto{}, false, err
	}
	if !info.Mode().IsRegular() {
		return EntradaManifiesto{}, false, fmt.Errorf("no es un archivo regular")
	}
	if err := os.MkdirAll(filepath.Dir(destino), 0o700); err != nil {
		return EntradaManifiesto{}, false, err
	}
	tmp, err := os.CreateTemp(filepath.Dir(destino), ".respaldo-*")
	if err != nil {
		return EntradaManifiesto{}, false, err
	}
	nombreTmp := tmp.Name()
	limpiar := true
	defer func() {
		if limpiar {
			_ = os.Remove(nombreTmp)
		}
	}()
	if err := tmp.Chmod(0o600); err != nil {
		_ = tmp.Close()
		return EntradaManifiesto{}, false, err
	}
	hash := sha256.New()
	n, err := io.Copy(io.MultiWriter(tmp, hash), f)
	if err == nil {
		err = tmp.Sync()
	}
	if cerrado := tmp.Close(); err == nil {
		err = cerrado
	}
	if err != nil {
		return EntradaManifiesto{}, false, err
	}
	if err := os.Rename(nombreTmp, destino); err != nil {
		return EntradaManifiesto{}, false, err
	}
	limpiar = false
	return EntradaManifiesto{Nombre: filepath.Base(destino), Bytes: n, SHA256: hex.EncodeToString(hash.Sum(nil))}, true, nil
}

func copiarVerificado(origen, destino string, esperado EntradaManifiesto) error {
	entrada, _, err := copiarConHash(origen, destino+".restauracion", false)
	if err != nil {
		return err
	}
	if entrada.Bytes != esperado.Bytes || entrada.SHA256 != esperado.SHA256 {
		_ = os.Remove(destino + ".restauracion")
		return fmt.Errorf("hash o tamaño no coincide")
	}
	return os.Rename(destino+".restauracion", destino)
}

func escribirAtomico(path string, data []byte, perm os.FileMode) error {
	tmp, err := os.CreateTemp(filepath.Dir(path), ".manifest-*")
	if err != nil {
		return err
	}
	nombreTmp := tmp.Name()
	limpiar := true
	defer func() {
		if limpiar {
			_ = os.Remove(nombreTmp)
		}
	}()
	if err := tmp.Chmod(perm); err != nil {
		_ = tmp.Close()
		return err
	}
	if _, err := tmp.Write(data); err != nil {
		_ = tmp.Close()
		return err
	}
	if err := tmp.Sync(); err != nil {
		_ = tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	if err := os.Rename(nombreTmp, path); err != nil {
		return err
	}
	limpiar = false
	return nil
}
