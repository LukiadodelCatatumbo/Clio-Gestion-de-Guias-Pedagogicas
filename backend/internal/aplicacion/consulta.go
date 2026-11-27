package aplicacion

import (
	"sena-pedagogica/backend/internal/dominio"
	"sena-pedagogica/backend/internal/puertos"
)

// ServicioConsulta agrupa los casos de uso de consulta pública o de
// diagnóstico: configuración compartida con el frontend, catálogos,
// instructores, auditoría (con permiso, controlado por el middleware).
type ServicioConsulta struct {
	cuentas     puertos.RepositorioCuentas
	auditoria   puertos.Auditoria
	claveDemo   string
	mostrarDemo bool
}

func NewServicioConsulta(cuentas puertos.RepositorioCuentas, auditoria puertos.Auditoria, claveDemo string) *ServicioConsulta {
	return NewServicioConsultaConDemo(cuentas, auditoria, claveDemo, true)
}

// NewServicioConsultaConDemo controla si /api/config debe publicar la
// información de demostración. En producción debe ser false.
func NewServicioConsultaConDemo(cuentas puertos.RepositorioCuentas, auditoria puertos.Auditoria, claveDemo string, mostrarDemo bool) *ServicioConsulta {
	return &ServicioConsulta{cuentas: cuentas, auditoria: auditoria, claveDemo: claveDemo, mostrarDemo: mostrarDemo}
}

// ConfiguracionDemo expone las cuentas demo y su clave compartida (app
// demostrativa) para la pista del login.
type ConfiguracionDemo struct {
	Clave   string              `json:"clave"`
	Cuentas []map[string]string `json:"cuentas"`
}

// Configuracion es la única fuente de verdad compartida con el frontend:
// estados (etiqueta y color), etiquetas de rol, momentos pedagógicos base
// del formato GFPI-F-135, acciones del registro de auditoría y cuentas
// demo. El frontend no replica estos valores.
type Configuracion struct {
	Estados  map[string]dominio.EstadoDef `json:"estados"`
	Roles    map[string]string            `json:"roles"`
	Momentos []dominio.MomentoDef         `json:"momentos"`
	Demo     ConfiguracionDemo            `json:"demo"`
	// Acciones de la auditoría (etiqueta y color): alimentan el filtro y las
	// insignias del panel. Las de sesión van aparte porque solo las consulta
	// el superadministrador (la coordinación sigue el flujo de las guías).
	Acciones       map[string]dominio.EstadoDef `json:"accionesAuditoria"`
	AccionesSesion map[string]dominio.EstadoDef `json:"accionesSesion"`
}

func (servicio *ServicioConsulta) Configuracion() Configuracion {
	cuentas := servicio.cuentas.Lista()
	cuentasDemo := make([]map[string]string, 0, len(cuentas))
	if servicio.mostrarDemo {
		for _, cuenta := range cuentas {
			cuentasDemo = append(cuentasDemo, map[string]string{"usuario": cuenta.Usuario, "rol": cuenta.Rol})
		}
	}
	claveDemo := ""
	if servicio.mostrarDemo {
		claveDemo = servicio.claveDemo
	}
	return Configuracion{
		Estados:        dominio.DefinicionEstados,
		Roles:          dominio.EtiquetasRoles,
		Momentos:       dominio.MomentosPedagogicos,
		Acciones:       dominio.DefinicionAccionesAuditoria,
		AccionesSesion: dominio.DefinicionAccionesSesion,
		Demo: ConfiguracionDemo{
			Clave:   claveDemo,
			Cuentas: cuentasDemo,
		},
	}
}

// Catalogo es la respuesta de GET /api/temas: programas con su orden de
// presentación y el catálogo de temas por programa.
type Catalogo struct {
	Programas []string            `json:"programas"`
	Temas     map[string][]string `json:"temas"`
}

func (servicio *ServicioConsulta) Catalogo() Catalogo {
	return Catalogo{Programas: dominio.OrdenProgramas, Temas: dominio.CatalogoTemas}
}

// Instructores devuelve el catálogo de instructores con su identidad
// {usuario, nombre}, derivado de las cuentas.
func (servicio *ServicioConsulta) Instructores() []dominio.AutorInfo {
	return servicio.cuentas.Instructores()
}

// RegistrosAuditoria devuelve una página del registro acotada por el
// filtro. Aquí se fijan la política de la paginación (valores por defecto
// y topes, como en Listar); el permiso de consulta lo controla el
// middleware con la matriz.
func (servicio *ServicioConsulta) RegistrosAuditoria(filtro dominio.FiltroAuditoria) dominio.ListaAuditoria {
	if filtro.Page < 1 {
		filtro.Page = 1
	}
	if filtro.Limit < 1 {
		filtro.Limit = 50
	}
	if filtro.Limit > 500 {
		filtro.Limit = 500
	}
	return servicio.auditoria.Consultar(filtro)
}
