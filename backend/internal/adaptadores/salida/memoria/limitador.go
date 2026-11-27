package memoria

import (
	"sync"
	"time"
)

// LimitadorLogin implementa puertos.LimitadorLogin en memoria, sin
// dependencias: ventana fija por IP (todas las peticiones) y bloqueo por
// usuario (solo fallos). La IP cliente la extrae el adaptador HTTP.
type LimitadorLogin struct {
	mu            sync.Mutex
	maxPorIP      int
	ventanaIP     time.Duration
	maxFallos     int
	ventanaFallos time.Duration
	intentosIP    map[string][]time.Time
	fallosUsuario map[string][]time.Time
}

func NewLimitadorLogin() *LimitadorLogin {
	return &LimitadorLogin{
		maxPorIP:      10,          // intentos por minuto y por IP
		ventanaIP:     time.Minute, //
		maxFallos:     5,           // fallos antes de bloquear la cuenta
		ventanaFallos: 15 * time.Minute,
		intentosIP:    map[string][]time.Time{},
		fallosUsuario: map[string][]time.Time{},
	}
}

// recortar deja en la lista solo las marcas dentro de la ventana.
func recortar(marcas []time.Time, ventana time.Duration, ahora time.Time) []time.Time {
	limite := ahora.Add(-ventana)
	marcasVigentes := marcas[:0]
	for _, marca := range marcas {
		if marca.After(limite) {
			marcasVigentes = append(marcasVigentes, marca)
		}
	}
	return marcasVigentes
}

// PermitirIP registra un intento desde la IP y dice si puede continuar;
// si no, devuelve los segundos de espera.
func (limitador *LimitadorLogin) PermitirIP(ip string) (bool, int) {
	limitador.mu.Lock()
	defer limitador.mu.Unlock()
	ahora := time.Now()
	limitador.intentosIP[ip] = recortar(limitador.intentosIP[ip], limitador.ventanaIP, ahora)
	if len(limitador.intentosIP[ip]) >= limitador.maxPorIP {
		espera := limitador.ventanaIP - ahora.Sub(limitador.intentosIP[ip][0])
		return false, int(espera.Seconds()) + 1
	}
	limitador.intentosIP[ip] = append(limitador.intentosIP[ip], ahora)
	return true, 0
}

// BloqueadoUsuario dice si la cuenta está bloqueada por fallos recientes;
// si lo está, devuelve los segundos de espera.
func (limitador *LimitadorLogin) BloqueadoUsuario(usuario string) (bool, int) {
	limitador.mu.Lock()
	defer limitador.mu.Unlock()
	ahora := time.Now()
	limitador.fallosUsuario[usuario] = recortar(limitador.fallosUsuario[usuario], limitador.ventanaFallos, ahora)
	if len(limitador.fallosUsuario[usuario]) >= limitador.maxFallos {
		espera := limitador.ventanaFallos - ahora.Sub(limitador.fallosUsuario[usuario][0])
		return true, int(espera.Seconds()) + 1
	}
	return false, 0
}

// RegistrarFallo anota un intento fallido de la cuenta.
func (limitador *LimitadorLogin) RegistrarFallo(usuario string) {
	limitador.mu.Lock()
	defer limitador.mu.Unlock()
	limitador.fallosUsuario[usuario] = append(limitador.fallosUsuario[usuario], time.Now())
}

// RegistrarExito limpia los fallos de la cuenta (ingresó bien).
func (limitador *LimitadorLogin) RegistrarExito(usuario string) {
	limitador.mu.Lock()
	defer limitador.mu.Unlock()
	delete(limitador.fallosUsuario, usuario)
}
