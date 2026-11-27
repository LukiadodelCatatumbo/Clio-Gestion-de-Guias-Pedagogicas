# Gestión de Páginas Pedagógicas · SENA

Plataforma web para la gestión de páginas pedagógicas (materiales de aprendizaje
asociados a programas de formación) del Servicio Nacional de Aprendizaje — SENA.

**Stack:** Golang (backend, stdlib + `golang.org/x/crypto` para bcrypt) + **Next.js 15
(App Router) + React 19 + Tailwind v3.4** (frontend) bajo el **estándar UI institucional
SENA** (MIV 2024 / Resolución 1825 de 2024): tokens W3C DTCG, modo claro/oscuro/
alto contraste AAA, componentes canónicos (`DashboardShell`, `ReusableTable`, `AccessibleDialog`,
`useConfirm`/`useToast`, capa de gráficas Nivo) y gate de calidad `check-ap-compliance`
(100/100 APPROVED). El build de producción del frontend es un **export estático** (`output: "export"`)
que se **incrusta en el binario de Go** con `go:embed`: un solo binario sirve la API y la interfaz.

**Política del equipo: NO usar npm, usar pnpm** (por seguridad). El
`pnpm-workspace.yaml` (workspace `tests/` + `allowBuilds`) es obligatorio
(pnpm 11 bloquea los postinstall por defecto). Las dependencias de producción
viven en `frontend/package.json` (auditadas contra el stack-manifest del estándar);
las de pruebas en `frontend/tests/package.json`.

## Estructura

```
sena-pedagogica/
├── backend/                      # API REST en Go — arquitectura hexagonal
│   ├── main.go                   # Raíz de composición: flags, wiring, timeouts, apagado graceful
│   ├── web.go                    # go:embed del export estático + resolución <ruta>/index.html
│   ├── GLOSARIO.md               # Guía de lectura: capas, puertos, variables y patrones
│   ├── internal/
│   │   ├── dominio/              # Núcleo: Guia, Momento, estados, matriz de permisos,
│   │   │                         # reglas de negocio y catálogos (cero dependencias)
│   │   ├── puertos/              # Interfaces: repositorios, hasher, sesiones, auditoría,
│   │   │                         # limitador, generador de IDs
│   │   ├── aplicacion/           # Casos de uso (ServicioGuias, ServicioAcceso,
│   │   │                         # ServicioConsulta) y errores de negocio
│   │   └── adaptadores/
│   │       ├── entrada/api/      # HTTP: rutas, CORS, middlewares + tests de integración
│   │       └── salida/           # almacenjson (JSON + escritura atómica), memoria
│   │                             # (sesiones + limitador), auditoriajsonl, bcryptseguro, cripto
│   └── data/                     # paginas.json, usuarios.json, auditoria.jsonl (se crean al primer arranque)
└── frontend/                     # Next.js 15 App Router bajo estándar UI institucional
    ├── app/                      # Rutas: /login, /dashboard, /guias/{nueva,detalle,editar},
    │                             # /auditoria + layout (anti-FOUC, Confirm/Toast/Auth providers),
    │                             # loading/error/not-found, globals.css (tokens MIV + print GFPI-F-135)
    ├── components/
    │   ├── layout/               # DashboardShell, Header 80px, Sidebar 256/48px (del estándar)
    │   ├── common/               # ReusableTable Two-Tier, FormComponent, StandardInput,
    │   │                         # ActionButton, AccessibleDialog, StatusBadge, PageHeading…
    │   ├── providers/            # ConfirmProvider (useConfirm z-80) y ToastProvider (useToast z-90)
    │   ├── charts/               # Capa canónica @nivo (ChartFrame, KpiTile, paleta CHART_SERIES)
    │   └── app/                  # Componentes de dominio: AsistenteGuia GFPI-F-135, VistaPreviaGuia,
    │                             # DialogoRechazo, ConfigBadge, accionesGuia (matriz por rol)
    ├── hooks/                    # useDirtyStateGuard, useUndoableAction, use-mobile (estándar)
    ├── src/
    │   ├── config/               # app.config.js + navigation.js (capa de adaptación del estándar)
    │   ├── context/              # AuthContext: sesión Bearer en localStorage.sesion, /api/me,
    │   │                         # config y catálogos compartidos
    │   └── services/api.js       # Cliente fetch (sin axios): todos los endpoints REST del backend
    ├── public/                   # fonts/inter-variable.woff2, logos SENA, sena-fondo-login.jpg
    ├── tests/                    # Workspace pnpm de la suite vitest (34 tests: backend fake sobre
    │                             # fetch mockeado + mocks de next/navigation)
    ├── next.config.mjs           # output: "export", trailingSlash: true, images unoptimized
    ├── tailwind.config.js        # darkMode: "class", screens.md 768px (tokens MIV)
    └── package.json              # deps de producción (auditadas contra stack-manifest.json)
```

## Cómo ejecutar

### Desarrollo (dos procesos)

1. **Backend** (puerto 8080; el CORS por defecto ya cubre el loopback en :3099):

   ```bash
   cd backend
   go run .
   ```

2. **Frontend** (puerto 3099; `NEXT_PUBLIC_API_BASE_URL` apunta al 8080 vía `.env.development`):

   ```bash
   cd frontend
   pnpm install   # instala el workspace raíz + tests/
   pnpm run dev
   ```

3. Abrir [http://localhost:3099](http://localhost:3099)

### Producción (un solo binario)

**Orden obligatorio:** primero el build del frontend (puebla
`backend/web/dist`; sin él `go build`/`go test` no compilan por el embed),
luego el binario de Go:

```bash
cd frontend && pnpm run build:embed   # next build → out/ → backend/web/dist
cd ../backend && go build -o sena-api .
./sena-api                            # http://localhost:8080 sirve API + UI
```

Flags: `-addr :8080`, `-data data/paginas.json`, `-cuentas data/usuarios.json`,
`-auditoria data/auditoria.jsonl`, `-cors http://localhost:3099` (orígenes
CORS separados por coma), `-proxy` (si corre detrás de un proxy de confianza
que establece `X-Forwarded-For`; sin ella la cabecera, falsificable, se
ignora), `-tls-cert certificado.pem` y `-tls-key clave.pem` (HTTPS directo),
`-backup DIR` (crea un respaldo verificable y termina), `-restore DIR`
(restaura un respaldo verificable y termina), `-webdir DIR` (sirve el frontend
desde un directorio en disco en vez del build embebido) y el modo administrativo
`-set-password usuario -clave nueva` (cambia una contraseña y termina).

`-demo` controla las cuentas demo y está activo por defecto para conservar el
entorno de demostración anterior, con la clave temporal `sena2026`. Para una
instalación de producción usa explícitamente `-demo=false`: el servidor exige
un archivo de cuentas con credenciales individuales, no expone `demo.clave` ni
la lista de cuentas en `/api/config` y rechaza el arranque si alguna cuenta
conserva la clave demo conocida.

Para HTTPS directo, proporciona ambos archivos:

```bash
./sena-api -tls-cert /ruta/certificado.pem -tls-key /ruta/clave.pem
```

Para crear un respaldo de las guías, cuentas y auditoría:

```bash
./sena-api -backup /ruta/respaldos
```

El comando crea un directorio con fecha, permisos restrictivos, un
`manifest.json` y hashes SHA-256. Para restaurar un respaldo se debe indicar
explícitamente su directorio; antes de reemplazar los datos se crea una copia
previa automática:

```bash
./sena-api -restore /ruta/respaldos/sena-20261125T120000.000000000Z
```

Para automatizar respaldos diarios en Linux se incluyen plantillas systemd en
[`deploy/systemd/`](</home/senafactory/Documentos/Guias%20Pedagogicas/sena-pedagogica/deploy/systemd>).
El temporizador conserva los 30 respaldos más recientes; revisa su README y
ajusta rutas, usuario, grupo y origen antes de instalarlo.

Al arrancar, el servidor también aplica una **migración idempotente** de
identidad: las páginas que guardaban el autor como nombre legible
("Instructor Carlos Mendoza") pasan a guardar el usuario de la cuenta
(`cmendoza`). El nombre legible vuelve a la API como `autorNombre` resuelto
desde las cuentas.

## API

| Método | Ruta                 | Descripción                                  |
|--------|----------------------|----------------------------------------------|
| GET    | `/api/paginas`       | Lista paginada con filtros `?q=&estado=&programa=&page=&limit=` → `{paginas, total, page, limit, totalPaginas}` |
| GET    | `/api/paginas/{id}`  | Detalle de una guía                          |
| POST   | `/api/paginas`       | Crear guía (solo instructores, a su nombre; acepta `momentos`) |
| PUT    | `/api/paginas/{id}`  | Actualizar guía (solo el instructor dueño, en borrador o revisión) |
| POST   | `/api/paginas/{id}/aprobar` | Coordinación aprueba: revisión → aprobada |
| POST   | `/api/paginas/{id}/devolver` | Coordinación rechaza con `comentario` obligatorio: → borrador |
| POST   | `/api/paginas/{id}/publicar` | El instructor publica: solo guías propias aprobadas → publicada |
| POST   | `/api/paginas/{id}/inhabilitar` | Inhabilitar/habilitar (solo superadmin) |
| DELETE | `/api/paginas/{id}`  | Eliminar guía (solo superadmin)              |
| GET    | `/api/config`        | Estados (etiqueta+color), roles, momentos base GFPI-F-135, acciones de auditoría (etiqueta+color: 8 de guías + 3 de sesión) y cuentas demo con su clave compartida — **fuente única para el frontend** |
| GET    | `/api/auditoria`     | Registros de auditoría paginados (coordinador/superadmin; `?usuario=&accion=&page=&limit=` — envelope `{registros, total, page, limit, totalPaginas}`, limit default 50 máx 500, filtros insensibles a mayúsculas). **Visibilidad por rol**: la coordinación ve solo las acciones sobre guías; los eventos de sesión (`login`, `login_fallido`, `logout`) son la vista de seguridad del superadministrador (el JSONL del disco siempre los registra todos) |
| GET    | `/api/stats`         | Estadísticas para el dashboard               |
| GET    | `/api/temas`         | Catálogo de temas por programa de formación  |
| GET    | `/api/instructores`  | Catálogo de instructores como `{usuario, nombre}` (derivado de las cuentas) |
| POST   | `/api/login`         | Iniciar sesión (`{usuario, clave}`) → token + permisos; con límite de intentos |
| POST   | `/api/logout`        | Cerrar sesión                                |
| GET    | `/api/me`            | Usuario de la sesión actual + sus permisos   |
| GET    | `/api/health`        | Health check                                 |

## Matriz de permisos (`backend/internal/dominio/reglas.go`)

La autorización vive en **una sola matriz** del dominio, consultada por los
middlewares HTTP (`exigeSesion` / `exigePermiso`) en cada ruta de mutación.
Las reglas que dependen del contenido de la guía (propiedad, estado actual)
están centralizadas en `dominio.ValidarCreacion` y `dominio.ValidarEdicion`.
El login y `/api/me` entregan al
frontend la fila de la matriz del usuario, de modo que la UI muestra sus
botones con las mismas reglas que aplica el servidor.

| Rol | Puede |
|-----|-------|
| **Superadministrador** (`superadmin`) | **Eliminar** e **inhabilitar/habilitar** guías (las inhabilitadas quedan grises y sin efecto; nadie más puede editarlas mientras lo estén) |
| **Coordinación Académica** (`coordinador`) | **Aprobar** (revisión → aprobada) o **rechazar con comentario** (devuelve a borrador). No crea, edita, elimina ni publica; para eliminar solicita al superadmin |
| **Instructor** (`cmendoza`, `arestrepo`, …) | **Crear** guías (a su nombre), **editar** las propias en borrador o revisión y **publicar** las propias que la coordinación ya aprobó |

**Flujo de la guía** (formato GFPI-F-135):

```
borrador ──(instructor envía)──▶ revisión ──(coordinación aprueba)──▶ aprobada
                                                                       │
        borrador ◀──(coordinación rechaza, con comentario obligatorio)──┘
        ▲                                                              │
        └──(instructor publica su guía aprobada)────────────▶ publicada
```

- La **coordinación no publica**: publica el instructor, dueño de la guía, y
  únicamente cuando está **aprobada**.
- El rechazo exige un **comentario** que la tarjeta muestra al instructor
  («Devuelta por la coordinación: …»); el comentario se limpia al reenviar a
  revisión.
- Una guía publicada ya no la modifica su instructor: la coordinación debe
  devolverla con comentario.
- El valor de `inhabilitada` enviado en un `PUT` se ignora siempre: solo
  cambia por el endpoint exclusivo del superadmin.

## Seguridad

- **Contraseñas**: se guarda como **hash bcrypt** (costo 10) en
  `data/usuarios.json`; nunca en texto plano en el código. Las cuentas demo
  comparten la clave `sena2026` (visible en la pantalla de login vía
  `/api/config`); cualquier cuenta puede cambiarse individualmente con
  `go run . -set-password usuario -clave nueva` (y reinicia el servidor; la
  pista del login aplica solo a las cuentas demo sin modificar).
- **Sesiones**: tokens Bearer en memoria con **expiración a 8 horas y
  renovación deslizante** (cada petición autenticada extiende la vigencia);
  poda de sesiones expiradas cada 10 minutos. El login devuelve `expiraEn`.
- **CORS**: solo orígenes autorizados (`-cors`, por defecto
  `http://localhost:3099`); sin `Origin` no se envían cabeceras CORS.
- **Limitador de login**: máx. 10 intentos/min por IP y bloqueo de la cuenta
  por 15 min tras 5 fallos consecutivos (respuestas **429** con segundos de
  espera). La IP cliente sale de `RemoteAddr`; con `-proxy` usa la primera IP
  de `X-Forwarded-For` (solo cuando hay un proxy de confianza, porque esa
  cabecera la puede enviar cualquier cliente).

## Robustez

- **Escritura atómica**: `paginas.json` y `usuarios.json` se guardan con
  temporal + `fsync` + `rename`, así que un corte de luz a mitad de escritura
  nunca deja un archivo corrupto a medio serializar.
- **Actualizaciones sin carrera (TOCTOU)**: el `PUT` valida las reglas de
  negocio y aplica la escritura bajo el mismo lock
  (`RepositorioGuias.ActualizarSi`), contra el estado vigente de la guía; el
  `DELETE` devuelve la guía eliminada para auditar el título realmente borrado.
- **Identidad por usuario**: el `autor` de una página es el usuario de la
  cuenta (`cmendoza`), no su nombre legible; FE y BE comparan por esa identidad
  estable. La API expone también `autorNombre` (nombre resuelto desde las
  cuentas) para mostrar en la interfaz.
- **Etiquetas siempre `[]`**: `etiquetas` nunca se serializa como `null`
  (se normaliza al cargar el archivo, al recibir mutaciones y al reescribir).
- **IDs con entropía**: los IDs nuevos usan `crypto/rand` (32 caracteres hex)
  en lugar del nanosegundo Unix.
- **Timeouts del servidor HTTP** (`ReadHeaderTimeout`, `ReadTimeout`,
  `WriteTimeout`, `IdleTimeout`) para que un cliente lento no sostenga
  conexiones indefinidamente (slowloris).
- **Apagado graceful**: Ctrl-C o SIGTERM dejan de aceptar conexiones nuevas,
  terminan las peticiones en curso (máx. 10 s) y salen con los datos ya en
  disco.
- **Auditoría**: quién hizo qué y cuándo (`login`, `login_fallido`, `logout`,
  `crear`, `editar`, `publicar`, `devolver`, `eliminar`, `inhabilitar`,
  `habilitar`, `cambiar_clave`) en `data/auditoria.jsonl` + stdout, consultable
  con `GET /api/auditoria` (paginada y con filtros) por coordinador o superadmin.
- **Panel de auditoría en la interfaz**: botón "📋 Auditoría" en el encabezado
  solo para los roles con el permiso `auditoria`; abre un modal con el registro
  paginado (más recientes primero), insignia coloreada por acción, usuario,
  fecha legible y detalle; filtros por usuario (texto) y por acción (catálogo
  desde `/api/config`), con el mismo debounce y paginación que el dashboard.
  La coordinación lo usa como seguimiento académico (quién creó, aprobó o
  publicó) y no ve los eventos de sesión; el superadmin también los ve.

## Doble fuente de verdad eliminada

El frontend **no replica** valores del backend: estados (etiqueta y color),
etiquetas de rol, momentos base y acciones de auditoría llegan por
`GET /api/config`; los catálogos de temas/instructores por sus endpoints; y los
permisos por login/`/api/me`. Si cambias algo en el backend
(`internal/dominio/`), la UI se actualiza sola al recargar.

## Paginación

`GET /api/paginas` acepta `page` (≥1, por defecto 1) y `limit` (1–100, por
defecto 12) y responde el envelope `{paginas, total, page, limit, totalPaginas}`.
El frontend muestra controles «Anterior / Siguiente» con el conteo y vuelve a
la página 1 al cambiar la búsqueda o los filtros.

## Tests y lint

```bash
# Backend (26 tests = 21 de integración HTTP [flujo completo
# aprobación→publicación→devolución, matriz de permisos, paginación, config,
# rate limit de login, expiración de sesión, auditoría y robustez: escritura
# atómica, TOCTOU, etiquetas, IDs, migración, X-Forwarded-For] + 5 unitarios
# del dominio [matriz, reglas de creación/edición y de flujo])
cd backend && go test ./...

# Frontend (34 tests con vitest + Testing Library, backend fake sobre fetch:
# login, guards de sesión, matriz de permisos, tabla Two-Tier, asistente por
# momentos GFPI-F-135, edición, visor, revisión de la coordinación,
# auditoría, toast y navegación)
cd frontend && pnpm test           # ejecuta el workspace tests/
cd frontend && pnpm run test:watch # modo observación

# Lint del frontend
cd frontend && pnpm lint

# Gate de calidad del estándar UI (herramienta externa; el paquete conserva su
# nombre original). Requiere dev server en :3099 y backend en :8080;
# objetivo: 100/100 APPROVED, 32/32 detectores
node <ruta-al-estándar>/sena-olympo-ui-standard/scripts/check-ap-compliance.mjs \
  frontend --url http://127.0.0.1:3099 --api-url http://127.0.0.1:8080 \
  --routes /,/login,/dashboard,/guias/nueva,/guias/detalle,/auditoria
```

## Funcionalidades

- **Dashboard** con conteos por estado (total, publicadas, aprobadas, en revisión, borradores).
- **Asistente de guías por secciones** (botón «＋ Nueva guía», solo instructores): paso de
  identificación (programa, tema, presentación, etiquetas y el instructor responsable —
  siempre el propio), **un paso por momento pedagógico** base del formato GFPI-F-135
  (Reflexión inicial, Contextualización, Apropiación y Transferencia, desde `/api/config`),
  con posibilidad de **agregar momentos adicionales** con nombre propio y quitarlos, y una
  **vista previa con la guía armada** (documento estilo GFPI-F-135) donde el instructor
  elige **Guardar como borrador** o **Enviar a revisión**.
- **Revisión de la coordinación en la tarjeta**: «Aprobar» y «Rechazar» (diálogo con
  comentario obligatorio) en las guías en revisión, y «Devolver» en las publicadas; el
  instructor ve **Publicar** solo en sus guías aprobadas.
- **Comentario de devolución visible** en la tarjeta del instructor («Devuelta por la
  coordinación: …») hasta que reenvía la guía a revisión.
- **Búsqueda** por título, descripción y etiquetas (con *debounce*).
- **Filtros** por estado (incluido «Aprobada») y **paginación** del grid.
- Estados: `borrador`, `revision`, `aprobada`, `publicada` con insignias de color.
- **Login** con cuentas demo desde `/api/config` y botón para mostrar/ocultar la contraseña,
  sobre un **fondo fotográfico del edificio SENA con la bandera de Colombia**
  (`frontend/public/img/sena-fondo-login.jpg`) con un velo verde institucional.
- **El dashboard usa la misma foto de fondo** con un velo verde más denso
  (`.app`), para que las tarjetas blancas resalten sin perder el ambiente SENA
  (chip activo en verde SENA y textos secundarios en blanco).
- **Confirmaciones con diálogo propio estilo SENA** (cerrar sesión, aprobar, publicar,
  eliminar e inhabilitar); el rechazo usa un diálogo con área de texto; el cierre
  automático por sesión expirada no pregunta.
- Persistencia en `backend/data/paginas.json` (datos de ejemplo en el primer arranque).
- UI con la identidad visual institucional del SENA.
