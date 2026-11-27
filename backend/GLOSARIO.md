# Glosario y guía de lectura del backend (Go · arquitectura hexagonal)

> Documento de apoyo para leer el código: la arquitectura hexagonal, las
> convenciones de nombres, los puertos y adaptadores, las variables clave por
> archivo, los patrones de Go y el orden recomendado de lectura.
> Complementa al README (uso y despliegue) y al RECAP.md (estado del proyecto).

## 1. La arquitectura explicada de forma sencilla

Si nunca has trabajado con arquitectura hexagonal, puedes entender este
backend como una oficina:

```text
Cliente o navegador
        ↓
Recepción: HTTP
        ↓
Encargados: casos de uso
        ↓
Reglamento: dominio
        ↓
Almacenes y herramientas externas
```

Cada parte tiene una responsabilidad concreta:

| Carpeta o archivo | Explicación sencilla | Ejemplo |
|---|---|---|
| `dominio/` | Contiene las reglas del negocio | Un instructor crea; la coordinación aprueba |
| `aplicacion/` | Organiza las operaciones completas | Crear, editar, aprobar o publicar una guía |
| `puertos/` | Define los contratos que necesita el sistema | “Debe existir una forma de guardar guías” |
| `adaptadores/entrada/` | Recibe solicitudes externas | Rutas HTTP como `POST /api/paginas` |
| `adaptadores/salida/` | Se comunica con archivos, memoria y seguridad | JSON, sesiones, bcrypt y auditoría |
| `main.go` | Conecta todas las piezas | Decide qué implementación concreta usar |

La regla más importante es esta:

```text
Entrada → Aplicación → Dominio
                         ↓
                      Puertos
                         ↓
                       Salida
```

Por ejemplo, cuando alguien publica una guía:

1. `api/servidor.go` recibe la petición.
2. `middlewares.go` comprueba la sesión y el permiso.
3. `aplicacion/guias.go` coordina la operación.
4. `dominio/reglas.go` verifica que la guía pueda publicarse.
5. `almacenjson/repo_guias.go` guarda el cambio en `paginas.json`.
6. `auditoriajsonl/auditoria.go` registra quién la publicó.

La entrada no debe decidir las reglas del negocio y el dominio no debe saber
si los datos se guardan en JSON, PostgreSQL o cualquier otro sistema.

## 2. La arquitectura en términos técnicos

El backend sigue la **arquitectura hexagonal** (puertos y adaptadores): la
lógica de negocio vive en el centro y no sabe nada de HTTP ni de archivos;
el mundo exterior se conecta por **puertos** (interfaces) que los
**adaptadores** implementan.

```
              adaptadores de ENTRADA
              (api: HTTP, CORS, middlewares)
                          │  llama
                          ▼
                 ┌── aplicacion ──┐      casos de uso (ServicioGuias,
                 │   dominio      │      ServicioAcceso, ServicioConsulta)
                 │   reglas       │      orquestan dominio + puertos
                 └────────────────┘
                          │  usa (interfaces)
                          ▼
                    puertos (interfaces: RepositorioGuias, RepositorioCuentas,
                             RepositorioSesiones, Auditoria, LimitadorLogin,
                             HasherClaves, GeneradorIDs)
                          │  implementados por
                          ▼
              adaptadores de SALIDA
              (almacenjson, memoria, auditoriajsonl, bcryptseguro, cripto)
```

**La regla de dependencias la protege el compilador** (cada capa es un
paquete Go en `internal/`):

```
dominio         no importa NADA interno (ni stdlib de transporte)
puertos         importa solo dominio (las interfaces lo tipan)
aplicacion      importa dominio + puertos
adaptadores/*   importan dominio + puertos (la entrada, además aplicacion)
main.go         importa todo: es la única raíz de composición
```

Quiere decir: si mañana cambias `paginas.json` por PostgreSQL, escribes otro
adaptador de salida que implemente los mismos puertos, cambias dos líneas en
`main.go` y ni el dominio ni los casos de uso se enteran.

## 3. Estructura de archivos

```
backend/
├── main.go                 ← raíz de composición: flags → adaptadores →
│                             servicios → mux HTTP (timeouts + apagado graceful)
├── web.go                  ← go:embed de la UI React + fallback SPA (se queda
│                             en la raíz: el embed no puede subir directorios)
├── data/                   ← paginas.json, usuarios.json, auditoria.jsonl
├── web/dist/               ← build del frontend (pnpm build lo puebla)
└── internal/
    ├── dominio/            ← el corazón: entidades + reglas, sin dependencias
    │   ├── guia.go         ←   Guia, Momento, 4 estados + DefinicionEstados
    │   ├── usuario.go      ←   Usuario, Roles, EtiquetasRoles, AutorInfo,
    │   │                       RegistroAuditoria, NormalizarUsuario
    │   ├── reglas.go       ←   matrizPermisos, TienePermiso, PermisosDe,
    │   │                       ValidarCreacion, ValidarEdicion,
    │   │                       PuedeAprobar, PuedeDevolver, PuedePublicar
    │   ├── catalogo.go     ←   CatalogoTemas, OrdenProgramas, TemaValido
    │   ├── momentos.go     ←   MomentosPedagogicos (base GFPI-F-135)
    │   └── reglas_test.go  ←   unit tests de las reglas puras
    ├── puertos/
    │   └── puertos.go      ← las 7 interfaces con su contrato documentado
    ├── aplicacion/
    │   ├── errores.go      ← ErrorRegla (403), ErrorValidacion (400),
    │   │                     ErrNoEncontrada (404), errores del login (401/429)
    │   ├── guias.go        ← ServicioGuias: Listar, Obtener, Crear, Editar,
    │   │                     Aprobar, Devolver, Publicar, Inhabilitar,
    │   │                     Eliminar, Estadisticas, Validar
    │   ├── acceso.go       ← ServicioAcceso: Login, Logout, CambiarClave
    │   └── consulta.go     ← ServicioConsulta: Configuracion, Catalogo,
    │                         Instructores, RegistrosAuditoria
    └── adaptadores/
        ├── entrada/api/    ← package api: el adaptador HTTP (delgado)
        │   ├── servidor.go ←   RegistrarRutas (todas las rutas), Cors,
        │   │                   ipDe (X-Forwarded-For con -proxy)
        │   ├── middlewares.go ← exigeSesion / exigePermiso
        │   ├── respuestas.go  ← writeJSON/writeError, GuiaVista (+autorNombre),
        │   │                   usuarioRespuesta, responderError (mapeo de
        │   │                   errores de aplicación → códigos HTTP)
        │   └── api_test.go    ← 21 tests de integración (HTTP real)
        └── salida/
            ├── almacenjson/   ← RepoGuias + RepoCuentas (JSON con mutex y
            │   │                 escritura atómica), escritura_atomica.go,
            │   │                 ClaveDemo, seed y MigrarAutores
            ├── memoria/       ← Sesiones (tokens deslizantes) + LimitadorLogin
            ├── auditoriajsonl/← Auditoria (JSONL + stdout)
            ├── bcryptseguro/  ← HasherBcrypt (costo inyectado por constructor)
            ├── cripto/        ← GeneradorRand (IDs "pg-" + 32 hex crypto/rand)
            └── respaldo/      ← copias verificables y restauración administrativa
```

## 4. La convención de nombres

El código mezcla deliberadamente **español e inglés** con un criterio fijo:

| Categoría | Idioma | Ejemplos |
|---|---|---|
| Tipos y structs del dominio | Español | `Guia`, `Momento`, `Usuario`, `RegistroAuditoria` |
| Constantes de dominio | Español | `EstadoBorrador`, `RolInstructor`, `AccionAprobar` |
| Puertos y adaptadores | Español descriptivo | `RepositorioGuias`, `HasherClaves`, `RepoGuias`, `LimitadorLogin` |
| Casos de uso | Español | `ServicioGuias.Crear`, `ServicioAcceso.Login` |
| Helpers de transporte | Español/inglés mixto | `writeJSON`, `exigeSesion`, `Cors`, `enteroEn` |

Variables globales (`var`) del dominio: `DefinicionEstados`, `EtiquetasRoles`,
`matrizPermisos`, `MomentosPedagogicos`, `CatalogoTemas`, `OrdenProgramas`,
`estadosValidos` (derivada).

## 5. Los sufijos que revelan la intención

- **`New*`** → constructor: `NewRepoGuias`, `NewServicioGuias`,
  `NewHasherBcrypt(costo)`, `NewLimitadorLogin`, `NewSesiones`.
- **`Repo*`** → adaptador que implementa un puerto de repositorio:
  `RepoGuias`, `RepoCuentas`.
- **`Servicio*`** → casos de uso de la capa de aplicación: `ServicioGuias`,
  `ServicioAcceso`, `ServicioConsulta`.
- **`*Locked`** → solo llamar con el mutex ya tomado (`guardar` en los repos,
  llamado con `defer Unlock()` activo).
- **`*Si`** → operación condicional bajo el mismo candado:
  `ActualizarSi(id, fn)` valida y escribe atómicamente (TOCTOU cerrado).
- **`*Con*`** → variante con parámetro extra: `NewSesionesConTTL(ttl)` (tests).
- **`Validar*` / `Puede*`** → reglas de dominio que devuelven `""` si procede
  o el mensaje de error si no: `ValidarEdicion`, `PuedePublicar`.
- **`con*` / `exige*`** → middlewares HTTP: `exigeSesion`, `exigePermiso`.
- **`normalizar*`** → garantiza invariantes: `Guia.Normalizar()`,
  `dominio.NormalizarUsuario`.

## 6. Los 4 structs que concentran el dominio

```
Guia (dominio/guia.go)       ← la guía de aprendizaje
├─ ID                        "pg-<32 hex>" con crypto/rand
├─ Titulo                    TEMA del catálogo (dominio/catalogo.go)
├─ Programa / Descripcion / Contenido
├─ Autor                     ¡el USUARIO de la cuenta! ("cmendoza")
├─ Estado                    borrador → revision → aprobada → publicada
├─ Etiquetas []string        búsqueda por etiqueta (nunca null)
├─ Momentos []Momento        secciones GFPI-F-135: {Nombre, Contenido}
├─ Comentario                motivo de rechazo (solo lo escribe el servidor)
├─ Inhabilitada              solo el superadmin la cambia
└─ CreatedAt / UpdatedAt     RFC3339

Usuario (dominio/usuario.go) ← cuenta de acceso
├─ Usuario                   la identidad ("cmendoza") — viaja en el token
├─ Nombre                    la etiqueta legible ("Instructor Carlos Mendoza")
├─ Rol                       coordinador | instructor | superadmin
└─ ClaveHash                 bcrypt (json:"hash") — nunca sale por la API

sesion (memoria/sesiones.go, privada) ← token activo
└─ usuario + expiracion      renovación deslizante a 8 h

RegistroAuditoria (dominio/usuario.go) ← una línea del JSONL
└─ Fecha + Usuario + Accion + Detalle
```

Dos "vistas" que no se guardan, solo se envían (adaptador HTTP):

- **`GuiaVista`** = `Guia` + `AutorNombre` (resuelto con
  `RepoCuentas.NombreAutor`).
- **`usuarioRespuesta`** = usuario + su fila de la matriz (`PermisosDe`).

## 7. Los 7 puertos (internal/puertos/puertos.go)

| Puerto | Qué abstrae | Implementación |
|---|---|---|
| `RepositorioGuias` | Listar, Obtener, Crear, **ActualizarSi**, Eliminar | almacenjson (paginas.json) |
| `RepositorioCuentas` | Lista, PorUsuario, PorNombre, Instructores, InstructorValido, UsuarioDeNombre, NombreAutor, CambiarClave | almacenjson (usuarios.json) |
| `RepositorioSesiones` | Crear, Buscar (renueva), Eliminar, TTL, Limpieza | memoria |
| `Auditoria` | Registrar, Ultimos | auditoriajsonl |
| `LimitadorLogin` | PermitirIP, BloqueadoUsuario, RegistrarFallo, RegistrarExito | memoria |
| `HasherClaves` | Hash, Verificar | bcryptseguro |
| `GeneradorIDs` | Nuevo | cripto |

Contrato clave de `ActualizarSi(id, fn)`: `fn` se ejecuta con el mutex tomado
y recibe el **estado vigente**; si devuelve un error, nada cambia y el error
viaja tal cual (los casos de uso devuelven `ErrorRegla`, que el HTTP traduce
a 403).

## 8. Glosario de variables por archivo

**aplicacion/guias.go** — el caso de uso más completo:
- `s.guias`, `s.cuentas`, `s.auditoria` → los puertos inyectados.
- `u dominio.Usuario` → el usuario autenticado que actúa (llega del middleware).
- `g / existente / ex` → la guía recibida y el estado vigente bajo lock.
- `ListaGuias{Guias, Total, Page, Limit, TotalPaginas}` → el envelope.
- `Estadisticas{Total, PorEstado, PorPrograma}` → dashboard.

**aplicacion/errores.go** — el contrato de errores con HTTP:
- `ErrorRegla{Msg}` → 403 · `ErrorValidacion{Msg}` → 400 ·
  `ErrNoEncontrada` → 404 · `ErrCredencialesInvalidas` → 401 ·
  `ErrorPeticiones{Espera}` / `ErrorCuentaBloqueada{Espera}` → 429.

**api/servidor.go** — el transporte:
- `Dependencias{Guias, Acceso, Consulta, Sesiones, Cuentas, ConfiarProxy}` →
  todo lo que las rutas necesitan (inyección desde main).
- `r.PathValue("id")` → el {id} del patrón del mux.
- `ipDe(r, confiarProxy)` → RemoteAddr o la primera IP de X-Forwarded-For.

**almacenjson/repo_guias.go** — el estado:
- `r.mu`, `r.guias []dominio.Guia`, `r.path`, `r.ids puertos.GeneradorIDs`.
- `guardar()` (con lock tomado) → `escrituraAtomica`.
- `sembrar()` → las 4 guías de ejemplo (IDs históricos pg-1..pg-4).
- `MigrarAutores(resolver)` → operación de mantenimiento llamada por main.

**memoria/limitador.go** — dos mapas gemelos de marcas de tiempo:
- `intentosIP map[string][]time.Time` (ventana 1 min, máx 10)
- `fallosUsuario map[string][]time.Time` (ventana 15 min, bloqueo a los 5)
- `recortar(marcas, ventana, ahora)` → poda fuera de ventana.

## 9. Patrones de Go que verás repetidos

```go
if err != nil { ... }                       // errores explícitos, no excepciones
g, ok := repo.Obtener(id)                   // "comma ok": existe o no
defer r.mu.Unlock()                         // libera el candado al salir
func (r *RepoGuias) Listar() []dominio.Guia // (r *RepoGuias) = método
json:"etiquetas"                            // tag: nombre del campo en el JSON
var _ puertos.RepositorioGuias = (*RepoGuias)(nil)  // verificación de que el adaptador implementa el puerto
var regla aplicacion.ErrorRegla
errors.As(err, &regla)                      // descifrar el tipo del error recibido
```

## 10. Orden de lectura recomendado

1. **dominio/guia.go** — la entidad y los 4 estados (60 líneas).
2. **dominio/reglas.go** — la matriz y las reglas puras (mensajes incluidos).
3. **puertos/puertos.go** — el contrato con el mundo exterior.
4. **aplicacion/guias.go** — un caso de uso completo (Crear y Editar enseñan todo).
5. **aplicacion/acceso.go** — el login (limitador + bcrypt + sesión + auditoría).
6. **adaptadores/salida/almacenjson/repo_guias.go** — persistencia atómica y ActualizarSi.
7. **adaptadores/entrada/api/servidor.go** — cómo una ruta HTTP delega en un caso de uso.
8. **main.go** — el wiring completo (ya todo tiene sentido al llegar aquí).

## 11. El esqueleto de todo caso de uso

```go
// en aplicacion (caso de uso):
g.Normalizar()
if err := s.Validar(g); err != nil { return err }              // 400
if msg := dominio.ReglaDeNegocio(u, ex, g); msg != "" {
    return aplicacion.ErrorRegla{Msg: msg}                     // 403
}
s.guias.ActualizarSi(id, func(ex) { ... aplicar ... })         // bajo lock
s.auditoria.Registrar(u.Usuario, accion, detalle)              // solo si hubo cambio

// en api (transporte) — siempre igual:
if err != nil { responderError(w, err, "no se pudo guardar"); return }
writeJSON(w, 200, vista(d.Cuentas, g))
```

La capa de entrada nunca toma decisiones de negocio; la capa de aplicación
nunca conoce HTTP; el dominio nunca conoce nada externo. Eso es la hexagonal.
