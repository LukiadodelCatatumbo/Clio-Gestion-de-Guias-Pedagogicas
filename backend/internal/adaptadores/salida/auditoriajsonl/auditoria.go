package auditoriajsonl

import (
	"bufio"
	"encoding/json"
	"log"
	"os"
	"strings"
	"sync"
	"time"

	"sena-pedagogica/backend/internal/dominio"
	"sena-pedagogica/backend/internal/puertos"
)

// Auditoria implementa puertos.Auditoria persistiendo los registros en JSONL
// (data/auditoria.jsonl) y reflejándolos en la salida estándar.
type Auditoria struct {
	mu   sync.Mutex
	path string
}

var _ puertos.Auditoria = (*Auditoria)(nil)

func NewAuditoria(path string) *Auditoria {
	return &Auditoria{path: path}
}

// Registrar anota un evento. Un error de disco nunca interrumpe la petición:
// solo se deja constancia en el log de la aplicación.
func (a *Auditoria) Registrar(usuario, accion, detalle string) {
	reg := dominio.RegistroAuditoria{
		Fecha:   time.Now().Format(time.RFC3339),
		Usuario: usuario,
		Accion:  accion,
		Detalle: detalle,
	}
	linea, err := json.Marshal(reg)
	if err != nil {
		log.Printf("AUDITORIA (registro no serializable): usuario=%s accion=%s", usuario, accion)
		return
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	f, err := os.OpenFile(a.path, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0o644)
	if err != nil {
		log.Printf("AUDITORIA (no se pudo abrir %s): %v", a.path, err)
		return
	}
	defer f.Close()
	if _, err := f.Write(append(linea, '\n')); err != nil {
		log.Printf("AUDITORIA (no se pudo escribir): %v", err)
	}
	log.Printf("AUDITORIA usuario=%s accion=%s detalle=%s", usuario, accion, detalle)
}

// Consultar devuelve la página de registros que pide el filtro, más
// recientes primero. El usuario y la acción se comparan de forma exacta
// sin distinguir mayúsculas; un filtro vacío no acota. Con SinSesion se
// excluyen los eventos de autenticación (visibilidad por rol). Las guardas
// de página y tamaño solo protegen la aritmética: la política de valores
// (por defecto y topes) la aplica el caso de uso.
func (a *Auditoria) Consultar(filtro dominio.FiltroAuditoria) dominio.ListaAuditoria {
	a.mu.Lock()
	defer a.mu.Unlock()
	registros := a.leerTodo()
	if filtro.SinSesion {
		sinSesion := make([]dominio.RegistroAuditoria, 0, len(registros))
		for _, reg := range registros {
			if !dominio.EsAccionDeSesion(reg.Accion) {
				sinSesion = append(sinSesion, reg)
			}
		}
		registros = sinSesion
	}
	if filtro.Usuario != "" {
		busqueda := dominio.NormalizarUsuario(filtro.Usuario)
		acotados := make([]dominio.RegistroAuditoria, 0, len(registros))
		for _, reg := range registros {
			if dominio.NormalizarUsuario(reg.Usuario) == busqueda {
				acotados = append(acotados, reg)
			}
		}
		registros = acotados
	}
	if filtro.Accion != "" {
		busqueda := strings.ToLower(strings.TrimSpace(filtro.Accion))
		acotados := make([]dominio.RegistroAuditoria, 0, len(registros))
		for _, reg := range registros {
			if strings.ToLower(reg.Accion) == busqueda {
				acotados = append(acotados, reg)
			}
		}
		registros = acotados
	}
	page, limit := filtro.Page, filtro.Limit
	if page < 1 {
		page = 1
	}
	if limit < 1 {
		limit = 1
	}
	pagina, total, totalPaginas := paginaReciente(registros, page, limit)
	return dominio.ListaAuditoria{
		Registros:    pagina,
		Total:        total,
		Page:         page,
		Limit:        limit,
		TotalPaginas: totalPaginas,
	}
}

// leerTodo carga los registros válidos del JSONL en orden cronológico (el
// orden en que se escribieron). Debe llamarse con el lock tomado.
func (a *Auditoria) leerTodo() []dominio.RegistroAuditoria {
	f, err := os.Open(a.path)
	if err != nil {
		return nil
	}
	defer f.Close()
	var registros []dominio.RegistroAuditoria
	sc := bufio.NewScanner(f)
	sc.Buffer(make([]byte, 0, 64*1024), 1024*1024)
	for sc.Scan() {
		var reg dominio.RegistroAuditoria
		if json.Unmarshal(sc.Bytes(), &reg) == nil {
			registros = append(registros, reg)
		}
	}
	return registros
}

// paginaReciente recorta la ventana de la página sobre la lista en orden
// cronológico y la invierte, para que la página 1 sea la más reciente.
// Requiere page y limit de al menos 1 (el llamador los normaliza).
// Devuelve la ventana (siempre no nil), el total de registros acotados y
// el número de páginas. Una página fuera del rango devuelve la ventana
// vacía; como page sale del rango antes de multiplicar, (page-1)*limit
// queda acotado por el total y no desborda aunque page llegue absurdo.
func paginaReciente(registros []dominio.RegistroAuditoria, page, limit int) ([]dominio.RegistroAuditoria, int, int) {
	total := len(registros)
	totalPaginas := 0
	if total > 0 {
		totalPaginas = (total-1)/limit + 1 // techo de total/limit, sin desborde
	}
	if page > totalPaginas {
		return []dominio.RegistroAuditoria{}, total, totalPaginas
	}
	fin := total - (page-1)*limit // seguro: (page-1)*limit <= total-1
	inicio := fin - limit
	if inicio < 0 {
		inicio = 0
	}
	ventana := make([]dominio.RegistroAuditoria, 0, fin-inicio)
	for i := fin - 1; i >= inicio; i-- {
		ventana = append(ventana, registros[i])
	}
	return ventana, total, totalPaginas
}
