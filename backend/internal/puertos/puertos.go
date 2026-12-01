package puertos

import (
	"time"

	"sena-pedagogica/backend/internal/dominio"
)

// Los puertos son las interfaces que la capa de aplicación usa para hablar
// con el mundo exterior. Los adaptadores (internal/adaptadores/salida)
// los implementan; el dominio y los casos de uso nunca importan adaptadores.

// GeneradorIDs produce identificadores únicos para las guías nuevas.
// El contrato incluye el prefijo del dominio ("pg-").
type GeneradorIDs interface {
	Nuevo() string
}

// HasherClaves deriva y verifica claves con una función de hash resistente.
// Hash se usa al crear/cambiar claves y devuelve errores de derivación;
// Verificar, al iniciar sesión.
type HasherClaves interface {
	Hash(clave string) (string, error)
	Verificar(hash, clave string) bool
}

// RepositorioGuias persiste las guías de aprendizaje. Todos los métodos son
// seguros para uso concurrente.
type RepositorioGuias interface {
	// Listar devuelve todas las guías ordenadas por fecha de creación
	// (más recientes primero).
	Listar() []dominio.Guia
	// Obtener devuelve la guía con ese ID y si existía.
	Obtener(id string) (dominio.Guia, bool)
	// Crear asigna ID y timestamps (CreatedAt/UpdatedAt) y persiste la guía.
	Crear(g dominio.Guia) (dominio.Guia, error)
	// ActualizarSi ejecuta fn sobre el estado vigente de la guía bajo el
	// mismo lock que la escritura (cierra la ventana TOCTOU del par
	// Get+Update). Si fn devuelve un error no se modifica nada y el error
	// viaja tal cual al llamador. Devuelve (guía actualizada, existed?, error).
	ActualizarSi(id string, fn func(existente dominio.Guia) (dominio.Guia, error)) (dominio.Guia, bool, error)
	// Eliminar quita la guía y la devuelve para auditar el título realmente
	// eliminado.
	Eliminar(id string) (dominio.Guia, bool, error)
}

// RepositorioCuentas consulta y mantiene las cuentas de acceso.
type RepositorioCuentas interface {
	// Lista devuelve una copia de todas las cuentas.
	Lista() []dominio.Usuario
	// PorUsuario busca por nombre de usuario exacto (para resolver sesiones).
	PorUsuario(usuario string) (dominio.Usuario, bool)
	// PorNombre busca por nombre de usuario insensible a mayúsculas
	// (para el login, como siempre funcionó).
	PorNombre(usuario string) (dominio.Usuario, bool)
	// Instructores devuelve las cuentas con rol instructor ({usuario, nombre}).
	Instructores() []dominio.AutorInfo
	// InstructorValido indica si el usuario corresponde a una cuenta instructora.
	InstructorValido(usuario string) bool
	// UsuarioDeNombre resuelve el nombre legible de una cuenta a su usuario
	// (migración de datos antiguos).
	UsuarioDeNombre(nombre string) (string, bool)
	// NombreAutor devuelve el nombre legible de un autor guardado como
	// usuario; acepta también el nombre antiguo y, si no corresponde a
	// ninguna cuenta, devuelve el valor tal cual.
	NombreAutor(autor string) string
	// CambiarClave guarda el hash bcrypt de la nueva clave de la cuenta;
	// devuelve error si la cuenta no existe.
	CambiarClave(usuario, hash string) error
}

// RepositorioSesiones mantiene los tokens de sesión activos con expiración
// y renovación deslizante.
type RepositorioSesiones interface {
	// Crear registra una sesión para el usuario y devuelve el token o un error
	// si no puede obtener entropía criptográfica.
	Crear(usuario string) (string, error)
	// Buscar devuelve el usuario del token si está vigente y renueva su
	// expiración; si expiró, lo elimina y falla.
	Buscar(token string) (string, bool)
	// Eliminar revoca el token (logout).
	Eliminar(token string)
	// TTL devuelve la vida de las sesiones (el login la expone como expiraEn).
	TTL() time.Duration
	// Limpieza elimina las sesiones expiradas y devuelve cuántas.
	Limpieza() int
}

// Auditoria registra los eventos de seguridad y negocio y permite su consulta.
type Auditoria interface {
	// Registrar anota un evento; nunca interrumpe la petición ante un error
	// de disco (solo deja constancia en el log de la aplicación).
	Registrar(usuario, accion, detalle string)
	// Consultar devuelve la página de registros que pide el filtro (más
	// recientes primero); los valores por defecto y los topes de la
	// paginación los fija el caso de uso.
	Consultar(filtro dominio.FiltroAuditoria) dominio.ListaAuditoria
}

// LimitadorLogin limita los intentos de inicio de sesión: ventana fija por IP
// (todas las peticiones) y bloqueo por usuario (solo fallos).
type LimitadorLogin interface {
	// PermitirIP registra un intento desde la IP y dice si puede continuar;
	// si no, devuelve los segundos de espera.
	PermitirIP(ip string) (bool, int)
	// BloqueadoUsuario dice si la cuenta está bloqueada por fallos recientes;
	// si lo está, devuelve los segundos de espera.
	BloqueadoUsuario(usuario string) (bool, int)
	// RegistrarFallo anota un intento fallido de la cuenta.
	RegistrarFallo(usuario string)
	// RegistrarExito limpia los fallos de la cuenta (ingresó bien).
	RegistrarExito(usuario string)
}
