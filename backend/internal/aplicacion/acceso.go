package aplicacion

import (
	"fmt"

	"sena-pedagogica/backend/internal/dominio"
	"sena-pedagogica/backend/internal/puertos"
)

// ServicioAcceso agrupa los casos de uso de autenticación: login (con
// limitador, verificación bcrypt, creación de sesión y auditoría) y logout.
// El cambio administrativo de clave (-set-password) va directo al
// repositorio desde main.go porque es una operación de arranque, no de
// sesión.
type ServicioAcceso struct {
	sesiones  puertos.RepositorioSesiones
	cuentas   puertos.RepositorioCuentas
	hasher    puertos.HasherClaves
	limitador puertos.LimitadorLogin
	auditoria puertos.Auditoria
}

func NewServicioAcceso(sesiones puertos.RepositorioSesiones, cuentas puertos.RepositorioCuentas, hasher puertos.HasherClaves, limitador puertos.LimitadorLogin, auditoria puertos.Auditoria) *ServicioAcceso {
	return &ServicioAcceso{sesiones: sesiones, cuentas: cuentas, hasher: hasher, limitador: limitador, auditoria: auditoria}
}

// ResultadoLogin es lo que el adaptador HTTP convierte en la respuesta del
// login: token, vigencia y usuario con su fila de permisos.
type ResultadoLogin struct {
	Token    string
	ExpiraEn int
	Usuario  dominio.Usuario
}

// Login valida las credenciales protegiéndose de abusos: primero la ventana
// por IP, luego el bloqueo por fallos de la cuenta. Un fallo se audita como
// login_fallido; un éxito limpia los fallos y crea la sesión.
func (servicio *ServicioAcceso) Login(usuario, clave, ip string) (ResultadoLogin, error) {
	usuario = dominio.NormalizarUsuario(usuario)
	if permitido, espera := servicio.limitador.PermitirIP(ip); !permitido {
		return ResultadoLogin{}, ErrorPeticiones{Espera: espera}
	}
	if bloqueado, espera := servicio.limitador.BloqueadoUsuario(usuario); bloqueado {
		return ResultadoLogin{}, ErrorCuentaBloqueada{Espera: espera}
	}
	cuenta, encontrada := servicio.cuentas.PorNombre(usuario)
	if !encontrada || !servicio.hasher.Verificar(cuenta.ClaveHash, clave) {
		servicio.limitador.RegistrarFallo(usuario)
		servicio.auditoria.Registrar(usuario, dominio.AccionLoginFallido, "")
		return ResultadoLogin{}, ErrCredencialesInvalidas
	}
	token, err := servicio.sesiones.Crear(cuenta.Usuario)
	if err != nil {
		return ResultadoLogin{}, fmt.Errorf("%w: %v", ErrCrearSesion, err)
	}
	servicio.limitador.RegistrarExito(usuario)
	servicio.auditoria.Registrar(cuenta.Usuario, dominio.AccionLogin, "")
	return ResultadoLogin{Token: token, ExpiraEn: int(servicio.sesiones.TTL().Seconds()), Usuario: cuenta}, nil
}

// Logout revoca el token; si era válido, deja constancia en la auditoría.
func (servicio *ServicioAcceso) Logout(token string) {
	if usuario, encontrada := servicio.sesiones.Buscar(token); encontrada {
		servicio.auditoria.Registrar(usuario, dominio.AccionLogout, "")
	}
	servicio.sesiones.Eliminar(token)
}
