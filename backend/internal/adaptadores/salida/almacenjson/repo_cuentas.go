package almacenjson

import (
	"encoding/json"
	"fmt"
	"os"
	"strings"
	"sync"

	"sena-pedagogica/backend/internal/dominio"
	"sena-pedagogica/backend/internal/puertos"
)

// ClaveDemo es la contraseña de todas las cuentas de demostración (se guarda
// solo como hash bcrypt; cada cuenta puede cambiarse individualmente con
// -set-password). La consulta GET /api/config la expone desde aquí vía la
// capa de aplicación.
const ClaveDemo = "sena2026"

// RepoCuentas implementa puertos.RepositorioCuentas con un archivo JSON
// (data/usuarios.json), creado con cuentas de demostración en el primer
// arranque.
type RepoCuentas struct {
	mu     sync.Mutex
	path   string
	lista  []dominio.Usuario
	hasher puertos.HasherClaves
}

var _ puertos.RepositorioCuentas = (*RepoCuentas)(nil)

func NewRepoCuentas(path string, hasher puertos.HasherClaves) (*RepoCuentas, error) {
	return NewRepoCuentasConOpciones(path, hasher, true)
}

// NewRepoCuentasConOpciones permite controlar si una instalación nueva puede
// crear las cuentas compartidas de demostración. En producción debe ser false:
// las cuentas se deben provisionar con credenciales individuales.
func NewRepoCuentasConOpciones(path string, hasher puertos.HasherClaves, sembrarDemo bool) (*RepoCuentas, error) {
	c := &RepoCuentas{path: path, hasher: hasher}
	data, err := os.ReadFile(path)
	if err != nil {
		if os.IsNotExist(err) {
			if !sembrarDemo {
				return nil, fmt.Errorf("no existe el archivo de cuentas %s; créalo con cuentas individuales o inicia con -demo", path)
			}
			if err2 := c.sembrar(); err2 != nil {
				return nil, err2
			}
			return c, c.guardar()
		}
		return nil, err
	}
	if err := json.Unmarshal(data, &c.lista); err != nil {
		return nil, fmt.Errorf("cuentas corruptas en %s: %w", path, err)
	}
	return c, nil
}

// sembrar crea las cuentas de demostración con la clave compartida
// ClaveDemo, guardada solo como hash bcrypt.
func (c *RepoCuentas) sembrar() error {
	c.lista = []dominio.Usuario{
		{Usuario: "superadmin", Nombre: "Superadministrador", Rol: dominio.RolSuperadmin},
		{Usuario: "coordinador", Nombre: "Coordinación Académica", Rol: dominio.RolCoordinador},
		{Usuario: "cmendoza", Nombre: "Instructor Carlos Mendoza", Rol: dominio.RolInstructor},
		{Usuario: "arestrepo", Nombre: "Instructora Ana Restrepo", Rol: dominio.RolInstructor},
		{Usuario: "jpalacios", Nombre: "Instructor Jorge Palacios", Rol: dominio.RolInstructor},
		{Usuario: "lgomez", Nombre: "Instructora Laura Gómez", Rol: dominio.RolInstructor},
		{Usuario: "mtorres", Nombre: "Instructora María Torres", Rol: dominio.RolInstructor},
		{Usuario: "dramirez", Nombre: "Instructor Diego Ramírez", Rol: dominio.RolInstructor},
		{Usuario: "cruiz", Nombre: "Instructor Camilo Ruiz", Rol: dominio.RolInstructor},
		{Usuario: "svaldes", Nombre: "Instructora Sofía Valdés", Rol: dominio.RolInstructor},
	}
	for i := range c.lista {
		hash, err := c.hasher.Hash(ClaveDemo)
		if err != nil {
			return fmt.Errorf("no se pudo generar el hash de la cuenta demo %q: %w", c.lista[i].Usuario, err)
		}
		c.lista[i].ClaveHash = hash
	}
	return nil
}

func (c *RepoCuentas) guardar() error {
	return guardarJSON(c.path, c.lista)
}

// indiceCuenta devuelve la posición de la primera cuenta que cumple el
// criterio indicado. Se usa para evitar repetir el mismo recorrido en las
// consultas y actualizaciones del repositorio.
func indiceCuenta(cuentas []dominio.Usuario, coincide func(dominio.Usuario) bool) int {
	for indice, cuenta := range cuentas {
		if coincide(cuenta) {
			return indice
		}
	}
	return -1
}

// Lista devuelve una copia de todas las cuentas.
func (c *RepoCuentas) Lista() []dominio.Usuario {
	c.mu.Lock()
	defer c.mu.Unlock()
	out := make([]dominio.Usuario, len(c.lista))
	copy(out, c.lista)
	return out
}

// TieneClaveDemo detecta si alguna cuenta todavía usa la credencial
// compartida conocida. main la utiliza para impedir un arranque accidental en
// producción con cuentas de demostración sin cambiar.
func (c *RepoCuentas) TieneClaveDemo() bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	return indiceCuenta(c.lista, func(cuenta dominio.Usuario) bool {
		return c.hasher.Verificar(cuenta.ClaveHash, ClaveDemo)
	}) >= 0
}

// PorUsuario busca una cuenta por su nombre de usuario (exacto); se usa para
// resolver el token de sesión.
func (c *RepoCuentas) PorUsuario(usuario string) (dominio.Usuario, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	indice := indiceCuenta(c.lista, func(cuenta dominio.Usuario) bool {
		return cuenta.Usuario == usuario
	})
	if indice >= 0 {
		return c.lista[indice], true
	}
	return dominio.Usuario{}, false
}

// PorNombre busca por nombre de usuario insensible a mayúsculas (el login
// siempre funcionó así).
func (c *RepoCuentas) PorNombre(usuario string) (dominio.Usuario, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	nombreNormalizado := strings.TrimSpace(usuario)
	indice := indiceCuenta(c.lista, func(cuenta dominio.Usuario) bool {
		return strings.EqualFold(cuenta.Usuario, nombreNormalizado)
	})
	if indice >= 0 {
		return c.lista[indice], true
	}
	return dominio.Usuario{}, false
}

// Instructores devuelve las cuentas con rol instructor ({usuario, nombre}):
// catálogo derivado de las cuentas (antes estaba hardcodeado).
func (c *RepoCuentas) Instructores() []dominio.AutorInfo {
	c.mu.Lock()
	defer c.mu.Unlock()
	out := []dominio.AutorInfo{}
	for _, u := range c.lista {
		if u.Rol == dominio.RolInstructor {
			out = append(out, dominio.AutorInfo{Usuario: u.Usuario, Nombre: u.Nombre})
		}
	}
	return out
}

// InstructorValido indica si el usuario corresponde a una cuenta instructora.
// El autor de una guía se guarda como usuario (identidad estable), no como
// nombre legible.
func (c *RepoCuentas) InstructorValido(usuario string) bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	return indiceCuenta(c.lista, func(cuenta dominio.Usuario) bool {
		return cuenta.Rol == dominio.RolInstructor && strings.EqualFold(cuenta.Usuario, usuario)
	}) >= 0
}

// UsuarioDeNombre resuelve el nombre legible de una cuenta a su usuario. Se
// usa en la migración de datos antiguos que guardaban el autor por nombre.
func (c *RepoCuentas) UsuarioDeNombre(nombre string) (string, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	indice := indiceCuenta(c.lista, func(cuenta dominio.Usuario) bool {
		return strings.EqualFold(cuenta.Nombre, nombre)
	})
	if indice >= 0 {
		return c.lista[indice].Usuario, true
	}
	return "", false
}

// NombreAutor devuelve el nombre legible de un autor guardado como usuario;
// si el valor no corresponde a ningún usuario (datos aún sin migrar) se
// acepta también como nombre legible, y si no, se muestra tal cual.
func (c *RepoCuentas) NombreAutor(autor string) string {
	c.mu.Lock()
	defer c.mu.Unlock()
	indice := indiceCuenta(c.lista, func(cuenta dominio.Usuario) bool {
		return strings.EqualFold(cuenta.Usuario, autor) || strings.EqualFold(cuenta.Nombre, autor)
	})
	if indice >= 0 {
		return c.lista[indice].Nombre
	}
	return autor
}

// CambiarClave guarda el hash bcrypt de la nueva clave de la cuenta (la capa
// de aplicación genera el hash con su HasherClaves); devuelve error si la
// cuenta no existe.
func (c *RepoCuentas) CambiarClave(usuario, hash string) error {
	c.mu.Lock()
	defer c.mu.Unlock()
	indice := indiceCuenta(c.lista, func(cuenta dominio.Usuario) bool {
		return strings.EqualFold(cuenta.Usuario, usuario)
	})
	if indice >= 0 {
		c.lista[indice].ClaveHash = hash
		return c.guardar()
	}
	return fmt.Errorf("la cuenta %q no existe", usuario)
}
