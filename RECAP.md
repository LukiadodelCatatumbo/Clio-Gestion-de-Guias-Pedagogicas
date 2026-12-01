# Recap / Prompt de continuación — Piloto Clio (Gestión de Páginas Pedagógicas SENA)

> Pega este documento tal cual en un chat nuevo para continuar el trabajo.

## Contexto del proyecto

App web full-stack para gestionar **páginas pedagógicas (guías de aprendizaje)** del SENA,
construida con **Golang** (backend: stdlib + `golang.org/x/crypto` para bcrypt — única
dependencia externa) y **Next.js 15 (App Router) + React 19 + Tailwind v3.4** (frontend)
bajo el **estándar UI institucional SENA v4.4** (MIV 2024 / Res. 1825 de 2024,
en `~/Descargas/sena-miv-2024-main/`): tokens W3C DTCG, claro/oscuro/alto contraste AAA,
componentes canónicos de la plantilla institucional y gate `check-ap-compliance` con veredicto
**100/100 APPROVED**. El build de producción del frontend es un **export estático**
(`output: "export"`, `trailingSlash: true`) que se **incrusta en el binario Go** con
`go:embed` (un solo binario sirve API + UI; ver "Orden de build").

**Marca del aplicativo: Clio** (2026-11-27, piloto para el producto final). La marca vive
exclusivamente en `frontend/src/config/app.config.js`: `name/shortName` = "Clio", lema
placeholder "Lema por definir" (pendiente de definición) y logos provisionales
(`public/img/logo-clio-marca.png` para la marca visible del header y los SVG provisionales
para la identidad restante). Sustituir por el arte final cuando exista: editar solo appConfig
y reemplazar los archivos de marca. La identidad institucional SENA se conserva intacta (logos SENA, entidad,
verde #39A900, MIV 2024 / Res. 1825).

**Política del equipo: NO usar npm, usar pnpm** (por seguridad). `packageManager: "pnpm@11.25.0"`
fijado en `frontend/package.json` y aprobación de builds en `frontend/pnpm-workspace.yaml`
(`allowBuilds: esbuild: true` — pnpm 11 bloquea postinstall por defecto).

## Estado vigente — 2026-12-01

Últimos cambios aplicados y comprobados:

- **Permisos y navegación**: `navigation.js` ya no mantiene un singleton mutable; el
  Sidebar y PageHeading derivan sus grupos desde `AuthContext`. Las cuentas y la clave
  demo tampoco se duplican en `CONFIG_VACIA` del frontend: `/api/config` las entrega
  cuando el modo demo está activo.
- **Dashboard sin truncamiento**: `listarTodasGuias()` recorre las páginas del endpoint
  (hasta 100 por solicitud) y entrega todas las guías a `ReusableTable`, que conserva
  filtros y paginación en cliente. No hay debounce en esa búsqueda de tabla.
- **Errores de seguridad explícitos**: `HasherClaves.Hash` y `RepositorioSesiones.Crear`
  devuelven errores; fallos de bcrypt o de `crypto/rand` se propagan sin emitir un hash
  o token degenerado. El login responde 500 si no puede crear la sesión.
- **React y accesibilidad**: `useAccionesGuia` actualiza las refs en `useEffect`;
  `AccessibilityWidget` resuelve nombres de acción desde `aria-label`,
  `aria-labelledby`, `title` o texto visible, sin inspeccionar `innerHTML` ni clases.
- **Dominio inmutable hacia consumidores**: catálogos, definiciones y permisos ya no
  exponen sus mapas/slices internos; sus funciones públicas devuelven copias.
- **Calidad verificada**: frontend 36/36 pruebas, `pnpm lint`, `pnpm build`, `go test
  ./...`, `go test -race ./...`, `go vet ./...` y `git diff --check` pasaron. Permanecen
  avisos no bloqueantes: atributos `unoptimized`/`priority` en el mock de `next/image`
  y la deprecación de `next lint`.

## Estructura

```
sena-pedagogica/
├── backend/                          # ARQUITECTURA HEXAGONAL (paquetes internal/)
│   ├── main.go                       # raíz de composición: flags, wiring adaptadores→
│   │                                 # servicios→api, timeouts, apagado graceful, migración
│   ├── web.go                        # //go:embed all:web/dist + handler estáticos SPA
│   │                                 # (⚠ la directiva es un comentario: no borrar)
│   ├── GLOSARIO.md                   # guía de lectura: capas, puertos, variables, patrones
│   ├── internal/
│   │   ├── dominio/                  # NÚCLEO (cero dependencias): guia.go (Guia, Momento,
│   │   │                             # estados), usuario.go (Usuario, Roles, RegistroAuditoria),
│   │   │                             # auditoria.go (FiltroAuditoria, ListaAuditoria,
│   │   │                             # acciones + DefinicionAccionesAuditoria),
│   │   │                             # reglas.go (matrizPermisos, ValidarCreacion/Edicion,
│   │   │                             # PuedeAprobar/Devolver/Publicar), catalogo.go,
│   │   │                             # momentos.go, reglas_test.go (5 unit tests)
│   │   ├── puertos/puertos.go        # 7 interfaces: RepositorioGuias, RepositorioCuentas,
│   │   │                             # RepositorioSesiones, Auditoria, LimitadorLogin,
│   │   │                             # HasherClaves, GeneradorIDs
│   │   ├── aplicacion/               # CASOS DE USO: guias.go (ServicioGuias: Listar/Crear/
│   │   │                             # Editar/Aprobar/Devolver/Publicar/Inhabilitar/Eliminar/
│   │   │                             # Estadisticas/Validar), acceso.go (Login/Logout/
│   │   │                             # CambiarClave), consulta.go (Configuracion/Catalogo/
│   │   │                             # Instructores/Auditoria), errores.go (ErrorRegla 403,
│   │   │                             # ErrorValidacion 400, ErrNoEncontrada 404, login 401/429)
│   │   └── adaptadores/
│   │       ├── entrada/api/          # servidor.go (rutas agrupadas + helpers JSON/respuestas),
│   │       │                         # middlewares (exigeSesion/exigePermiso), respuestas.go
│   │       │                         # (GuiaVista + autorNombre, responderError), api_test.go
│   │       │                         # (25 integración) + api_test_helpers_test.go
│   │       └── salida/
│   │           ├── almacenjson/      # RepoGuias (seed pg-1..4, MigrarAutores, ActualizarSi
│   │           │                     # bajo lock, escritura atómica), RepoCuentas + indiceCuenta,
│   │           │                     # ClaveDemo
│   │           ├── memoria/          # Sesiones (deslizantes 8h) + LimitadorLogin (10/min IP,
│   │           │                     # bloqueo 15 min tras 5 fallos)
│   │           ├── auditoriajsonl/   # JSONL data/auditoria.jsonl + stdout + Ultimos
│   │           ├── bcryptseguro/     # HasherBcrypt (costo inyectado: 10 prod / 4 tests)
│   │           └── cripto/           # GeneradorRand (IDs pg- + 32 hex crypto/rand)
│   ├── go.mod/go.sum                 # go 1.26 + golang.org/x/crypto (única dependencia)
│   ├── web/dist/                     # export estático de Next.js (pnpm build:embed; NO editar a mano)
│   └── data/                         # paginas.json, usuarios.json (bcrypt), auditoria.jsonl
├── frontend/                          # Next.js 15 App Router (estándar UI institucional)
│   ├── app/                           # /login, /dashboard, /guias/{nueva,detalle,editar},
│   │                                  # /auditoria + layout (anti-FOUC + providers
│   │                                  # Confirm/Toast/Auth) + loading/error/not-found
│   ├── components/layout|common|providers|charts/  # componentes canónicos del estándar
│   ├── components/app/                # dominio: AsistenteGuia (GFPI-F-135), VistaPreviaGuia,
│   │                                  # DialogoRechazo, ConfigBadge, accionesGuia
│   ├── src/config/                    # app.config.js + navigation.js (adaptación)
│   ├── src/context/AuthContext.jsx    # sesión Bearer (localStorage.sesion) + /api/me
│   ├── src/services/api.js            # cliente fetch de todos los endpoints REST
│   ├── tests/                         # workspace pnpm con la suite vitest (36 tests,
│   │                                  # backend fake sobre fetch + mocks de next/navigation)
│   ├── public/                        # fonts/inter-variable.woff2, logos SENA, sena-fondo-login.jpg
│   ├── next.config.mjs                # output: "export", trailingSlash: true
│   ├── tailwind.config.js             # darkMode "class", screens.md 768px (tokens MIV)
│   └── package.json                   # deps de producción (auditadas vs stack-manifest.json)
└── README.md                          # documentación completa
```

## Orden de build (importante)

`pnpm run build:embed` compila el export estático a `out/` y lo copia a
`backend/web/dist` (limpiando `out/`). **Correr `pnpm build:embed`
ANTES de `go build`/`go test`**: sin ese directorio el `//go:embed all:web/dist` no compila.

```bash
cd frontend && pnpm install && pnpm run build:embed
cd ../backend && go build -o /tmp/sena-api . && /tmp/sena-api   # API + UI en :8080
```

Desarrollo: backend con `go run .` (el CORS por defecto ya cubre el loopback en :3099)
y front con `pnpm dev` (puerto 3099 del estándar; `.env.development` fija la API en :8080).
Un fallo de red (backend caído) muestra en la UI un mensaje accionable en lugar del
"Failed to fetch" del navegador.

## Seguridad implementada (prioridad 1, COMPLETA)

1. **Cuentas con bcrypt**: las claves viven como hash bcrypt (costo 10) en
   `data/usuarios.json` (seed al primer arranque con las mismas 10 cuentas).
   **Clave compartida de demostración `sena2026` para todas las cuentas**
   (decisión del usuario tras probar claves individuales `sena2026.<usuario>`):
   el backend la conserva para sembrar cuentas demo y la expone por `/api/config`
   (`demo.clave`) para la pantalla de login; ya no se replica en el bundle del frontend.
   Cambio de clave individual administrativo:
   `go run . -set-password usuario -clave nueva` (requiere reinicio; la pista
   del login aplica solo a las cuentas demo sin modificar). `instructores.go`
   ELIMINADO: el catálogo de instructores se deriva de las cuentas con rol
   instructor. `HasherClaves.Hash` devuelve errores (incluida la clave sobre el
   máximo de bcrypt); el arranque y `-set-password` fallan explícitamente sin panic.
2. **Sesiones con expiración**: TTL 8 h con **renovación deslizante** (cada petición
   autenticada extiende la vigencia), poda cada 10 min desde main, `expiraEn` en el login.
   La generación de tokens propaga errores de `crypto/rand`; un fallo no registra ni
   devuelve una sesión.
3. **CORS por origen**: `-cors` (default `http://localhost:3099,http://127.0.0.1:3099` — loopback
   en el puerto de desarrollo del front; lista por coma); refleja
   el Origin solo si está autorizado; sin Origin no hay cabeceras CORS;
   `Access-Control-Allow-Headers` incluye Authorization.
4. **Rate limiting de login**: 10 intentos/min por IP + bloqueo de cuenta 15 min tras 5
   fallos (429 con segundos de espera; éxito limpia fallos). La IP sale de RemoteAddr;
   con `-proxy` usa la primera IP de X-Forwarded-For (solo con proxy de confianza).
5. **Auditoría**: JSONL en `data/auditoria.jsonl` + stdout. Acciones: login, login_fallido,
   logout, crear, editar, publicar, devolver, eliminar, inhabilitar, habilitar, cambiar_clave.
   `GET /api/auditoria?limit=` (default 50, máx 500, más recientes primero) solo para
   coordinador/superadmin (acción `auditoria` en la matriz → llega a la UI vía /api/me).
   El panel en la UI permite filtrar por usuario/acción y paginar los resultados.

## Modelo de datos (Pagina)

`id, titulo (TEMA del catálogo), descripcion, programa, contenido, autor (USUARIO de la cuenta,
ej. cmendoza — identidad estable), estado, etiquetas[] (nunca null), momentos[]
([{nombre, contenido} — secciones GFPI-F-135; extensibles]), comentario (motivo de devolución
de la coordinación, lo escribe el servidor), inhabilitada (bool), createdAt, updatedAt`.
Las respuestas de la API añaden `autorNombre` (nombre legible resuelto desde las cuentas).

**Estados y flujo (internal/dominio/guia.go):**
```
borrador ─(instructor envía)→ revisión ─(coordinación aprueba)→ aprobada
                                                                │
        borrador ◀─(coordinación rechaza, comentario obligatorio)┘
        ▲                                                            │
        └─(instructor publica su guía aprobada)───────────▶ publicada
```

## Matriz de permisos (internal/dominio/reglas.go) — única fuente de verdad

```go
matrizPermisos = {
  coordinador: {aprobar, auditoria},   // aprueba o rechaza; NO crea/edita/elimina/publica
  instructor:  {crear, editar, publicar}, // publica SOLO sus guías aprobadas
  superadmin:  {inhabilitar, eliminar, auditoria},
}
```

- Middlewares HTTP `exigeSesion(sesiones, cuentas, ...)` (resuelve token→Usuario vía cuentas, 401) y
  `exigePermiso(...)` (matriz en dominio, 403). Reglas dependientes del contenido de la guía en
  `validarCreacion(u,p)` y `validarEdicion(u, existente, nueva)`; los endpoints
  /aprobar /devolver /publicar validan estado y propiedad DENTRO de `ActualizarSi`
  (bajo el mismo lock, `errorRegla` → 403).
- `POST /api/login` y `GET /api/me` devuelven `permisos: matrizPermisos[rol]` → la UI
  gobierne sus botones con esa matriz (Nueva guía = crear, Aprobar = aprobar, etc.).

## Reglas de negocio del flujo (validadas SIEMPRE en el servidor)

1. Solo los instructores **crean** guías, a su propio nombre (403 para coordinador/superadmin).
2. La coordinación **aprueba** (revisión→aprobada) o **rechaza** con comentario
   obligatorio (revisión/aprobada/publicada→borrador); no crea ni edita; para eliminar
   solicita al superadmin.
3. **Publicar es del instructor**: solo guías propias y solo desde `aprobada` (403 si no).
4. Una guía **publicada NO la modifica el instructor** → 403 ("pide a la coordinación que
   la devuelva"); una **aprobada** tampoco se edita.
5. El instructor no puede cambiar el `autor` de su guía (no reasignar a otro) → 403.
6. `inhabilitada` y `comentario` enviados por el cliente en un PUT **se ignoran siempre**
   (los escribe el servidor por sus endpoints exclusivos); al reenviar a revisión el
   comentario se limpia.
7. El rechazo sin comentario → 400 "el comentario de rechazo es obligatorio"; devolver
   una guía ya en borrador → 403.

## API (todas JSON, prefijo /api)

- `POST /api/login` `{usuario, clave}` → `{token, usuario, nombre, rol, permisos, expiraEn}`
  con rate limiting (429 si IP/cuenta bloqueada) y auditoría
- `POST /api/logout` (audita), `GET /api/me` → usuario + permisos
- `GET /api/config` (público) → `{estados: {id: {label, color}} (4: borrador, revision,
  aprobada, publicada), roles: {id: {label}}, momentos: [{nombre, descripcion}] (4 base
  GFPI-F-135), accionesAuditoria: {id: {label, color}} (8 acciones de guías),
  accionesSesion: {id: {label, color}} (3: login, login_fallido, logout — solo las
  consume el superadmin), demo: {clave: "sena2026", cuentas: [{usuario, rol}]}}`
- `GET /api/paginas` con filtros `?q=&estado=&programa=&page=&limit=` (público)
  → **envelope** `{paginas, total, page, limit, totalPaginas}` (limit default 12, acotado 1–100)
- `GET /api/paginas/{id}` (público)
- `POST /api/paginas` (exigePermiso crear; SOLO instructor, a su nombre; acepta `momentos`; audita)
- `PUT /api/paginas/{id}` (exigePermiso editar; solo dueño, borrador/revisión; audita editar)
- `POST /api/paginas/{id}/aprobar` (exigePermiso aprobar; revisión→aprobada; audita aprobar)
- `POST /api/paginas/{id}/devolver` `{comentario}` (exigePermiso aprobar; comentario
  obligatorio →400; →borrador; audita devolver)
- `POST /api/paginas/{id}/publicar` (exigePermiso publicar; SOLO dueño, solo aprobada; audita publicar)
- `POST /api/paginas/{id}/inhabilitar` `{inhabilitada: bool}` (SOLO superadmin; audita)
- `DELETE /api/paginas/{id}` (SOLO superadmin; audita)
- `GET /api/auditoria` (coordinador/superadmin) con `?usuario=&accion=&page=&limit=`
  → **envelope** `{registros, total, page, limit, totalPaginas}` (limit default 50,
  acotado 1–500; filtros exactos insensibles a mayúsculas, combinables; página 1 =
  registros más recientes; retrocompatible con el `?limit=` anterior)
- `GET /api/temas` → `{programas: [], temas: {programa: [temas]}}` (catálogo ADSO: 12 temas)
- `GET /api/instructores` → `{instructores: [{usuario, nombre}]}` derivado de las cuentas
  instructor (ya no lo consume el formulario: el responsable siempre es el propio instructor)
- `GET /api/stats`, `GET /api/health`

## Frontend (React)

- Pantalla de login con cuentas demo desde `/api/config` y la clave compartida
  visible (`demo.clave` = `sena2026`); botón mostrar/ocultar contraseña; **fondo
  fotográfico del edificio SENA con la bandera de Colombia** (`.login-fondo` con la foto
  en `public/img/sena-fondo-login.jpg` + velo verde institucional
  `linear-gradient` para legibilidad); sesión persistida en
  `localStorage` (`sesion`), validada con `/api/me` al cargar (si
  expira se descarta; refresca `permisos`).
- **Confirmaciones con diálogo SENA** (componente `Confirmacion` con `role="dialog"`,
  icono SVG, botones Cancelar + acción): cerrar sesión (icono encendido verde), eliminar e
  inhabilitar (advertencia roja). Sin `confirm()` nativo. Cierre automático por sesión
  expirada no pregunta.
- Toast con timer en `useRef` (cleanup); `useCallback` en cargar/cerrarSesion/mostrarToast
  (sin eslint-disable); ESLint 9 (`pnpm lint` pasa).
- Paginación de tabla: controles «Anterior / Página X de Y · N páginas / Siguiente»;
  reset a página 1 al filtrar. El dashboard recupera todas las páginas del backend en
  solicitudes de hasta 100 registros y luego filtra/pagina en cliente; el campo de
  búsqueda de `ReusableTable` no usa debounce.
- **AsistenteGuia por pasos** (reemplaza al modal CRUD): paso 1 identificación (programa,
  tema dependiente del catálogo, presentación, etiquetas y "Instructor responsable" como
  campo de solo lectura con el propio instructor); un paso por momento pedagógico base
  (de config.momentos) con contenido obligatorio; "＋ Agregar momento" añade momentos con
  nombre propio (quitables); "VistaPreviaGuia" arma el documento GFPI-F-135 (portada
  verde, identificación, presentación, momentos 3.1..3.n) y ofrece Guardar como borrador /
  Enviar a revisión (crear) o Guardar cambios / Guardar y enviar a revisión (editar).
- Tarjetas: insignias de estado (color desde config) + "Inhabilitada", acciones por matriz
  (superadmin: Inhabilitar/Habilitar + Eliminar; coordinador: Aprobar/Rechazar en
  revisión y Devolver en publicadas; instructor: Editar en las propias borrador/revisión
  y Publicar en las propias aprobadas) y caja "↩ Devuelta por la coordinación: <comentario>"
  cuando estado=borrador y hay comentario. **Todas las tarjetas tienen "Ver"** (cualquier rol).
- **VisorGuia (2026-11-20)**: botón "Ver" en cada tarjeta abre un modal ancho con la guía
  completa en formato GFPI-F-135 (reutiliza VistaPreviaGuia, que ahora recibe
  `instructorNombre` como prop: el asistente pasa `sesion.nombre` y el visor el
  `autorNombre` de la guía). Muestra portada verde, identificación, presentación y momentos
  3.1..3.n; si estado=borrador y hay comentario, muestra la caja "↩ Devuelta por la
  coordinación" ENCIMA del documento (fuera del papel). "Descargar PDF" llama
  `window.print()` y el CSS `@media print` deja en la hoja solo el documento
  (`body:has(.visor-guia)` + portada con `print-color-adjust: exact`). Los datos vienen
  de la lista (GuiaVista ya incluye momentos): sin fetch extra ni cambios de backend.
- Textos de usuario en "guías" (botón "＋ Nueva guía", toasts, contadores, paginación);
  desde el rebranding de 2026-11-27 el encabezado muestra la marca **Clio** con lema
  placeholder ("Lema por definir") junto al logo SENA institucional — todo desde
  `appConfig` (ver "Contexto del proyecto").
- **Fondo fotográfico del SENA también en el dashboard** (`.app` con la misma foto +
  velo verde denso `rgba(45,133,0,.86)→rgba(30,33,38,.93)`, `background-attachment: fixed`);
  chip activo en verde SENA, textos secundarios (footer, cargando, paginación) en blanco
  translúcido para contraste sobre el fondo oscuro.

## Estado de pruebas (todo verificado)

- **ACTUALIZACIÓN MÁS RECIENTE (2026-11-30)**:
  - **Navegación**: "Listado de guías" ahora es una acción directa dentro del grupo
    "SISTEMA" en `src/config/navigation.js`; "Nueva guía" queda como acción de
    "GESTIÓN FORMATIVA". Se eliminó el enlace duplicado "Todas las guías".
  - **Dashboard**: se retiró el encabezado repetido "Listado de guías" del componente
    `ReusableTable`; la tabla conserva la búsqueda, filtros, paginación y acciones según
    el rol. El encabezado superior se muestra solo cuando tiene título, descripción o
    acciones disponibles.
  - **Hidratación de Next/React**: se corrigió la diferencia entre el HTML del servidor y
    el navegador causada por leer `localStorage` durante el primer render. `AuthContext`
    inicia ambos lados con la misma sesión vacía, recupera la sesión después de montar y
    expone `sesionCargada`; las rutas protegidas esperan ese estado antes de redirigir.
  - **Validación**: `pnpm test` → **35/35 OK**; `pnpm lint` sin errores; `git diff --check`
    sin errores. Las advertencias de `unoptimized` y `priority` provienen del mock de
    `next/image` usado por las pruebas, no de un fallo funcional de la aplicación.
  - **Detalle de guías**: se eliminó el botón secundario "Editar" que duplicaba la acción
    "Editar esta guía".
  - **Marca visible**: el logo de Clio usa `public/img/logo-clio-marca.png`, con fondo
    transparente y recorte circular en el header, conservando los colores del arte original.
  - **FOUC/FART del tema**: `public/theme-init.js` se carga de forma síncrona en el `<head>`,
    aplica el tema antes del primer pintado y marca `data-theme-ready`; mientras tanto el
    body permanece oculto. El cambio en vivo usa `document.startViewTransition` cuando está
    disponible, dura 100 ms, fija el fondo de `html/body` y tiene un fallback atómico sin
    transiciones intermedias. También se eliminó la transición de color del contenedor
    principal y del header que provocaba el destello claro.
  - **Panel de accesibilidad**: la apertura lateral se hizo más rápida (`300 ms → 160 ms`)
    y el fondo (`250 ms → 140 ms`) para que el panel se despliegue sin sensación de lentitud.
  - **Distribución**: después de los cambios visuales se ejecutó `pnpm build:embed`, por lo
    que `backend/web/dist` contiene la versión actualizada que sirve el binario Go.

- **REBRANDING "CLIO" + PASADA DE CALIDAD POST-LIMPIEZA (2026-11-27)**: el piloto pasó de
  marca neutralizada a **Clio** (detalles de marca en "Contexto del proyecto") y se
  depuró la plantilla. Cambios:
  - **Marca**: header (wordmark "Clio" + lema placeholder + monograma provisional),
    título de pestaña (`app/layout.jsx` vía appConfig), badge de `not-found.jsx`, fondo
    del login y favicon — todo desde `app.config.js` (sin strings sueltos); fuera los
    fallbacks "OLIMPO" y el lema "Descubre tu grandeza." de `Header.jsx`; eliminado el
    laurel (`logo-black.png`/`logo-white.png`); `routes.notFound` muerta fuera de appConfig.
  - **Limpieza (−32 archivos sin uso)**: 10 wrappers de gráficas + sus impls
    `charts/nivo/` con dependencias @nivo NO instaladas (quedan DonutChart/RankingBarChart
    con BarImpl/PieImpl y la capa compartida ChartFrame/ChartDataTable/ChartZoom/chartTokens),
    `KpiGrid`/`KpiTile`/barrel `charts/index.js`, `BulkUploadWizard`/`DropZone`/
    `FormComponent`/`StatusBadge`/`ToggleSwitch` y hooks `use-mobile`/`useUndoableAction`.
  - **Buscador global (Ctrl+K)** reducido a la categoría real "module": sin categorías
    fantasma (person/curriculum/academic/territory), sin `FALLBACK_SUGGESTIONS`
    ("Centros/ADSO/Directorio/Ficha") ni recientes falsos (`mod-centers`...).
  - **"Olympo" neutralizado** además en `.eslintrc.json` (mensajes), `globals.css`
    (banners), `package.json` (description), `pnpm-workspace.yaml`, README y este RECAP
    (queda solo la ruta del comando gate externo, herramienta de terceros).
  - **Verificación**: gate `check-ap-compliance` **100/100 APPROVED** (32/32 detectores,
    62 archivos, 6 rutas runtime); vitest **35/35**; `go vet` y `go test ./...` OK;
    lint limpio; `pnpm build` + `pnpm build:embed` regenerados (dist sin "OLIMPO").
  - **Pruebas GUI black-box (3 roles, 9 puntos PASS)**: login válido/inválido, dashboard
    (KPIs/donut/barras/tabla), ciclo completo borrador→revisión→(rechazo con comentario
    visible al instructor)→aprobada→publicada sobre la guía de prueba "Pruebas y Calidad
    de Software" (cmendoza, etiquetas #pruebas-calidad #clio-piloto, quedó **Publicada**),
    auditoría con el flujo completo + filtro por acción, validación de tema vacío, modo
    oscuro, matriz de permisos por rol. Capturas en `gui-test-screenshots/`.
  - **Hallazgos menores (sin bloqueo)**: advertencia dev de key duplicada `/dashboard`
    en el breadcrumb (`components/common/PageHeading.jsx:60` usa `crumb.href` como key;
    preexistente, solo consola dev — corregir con key compuesta `index+href` si se quiere);
    las etiquetas se separan por coma (con espacios la UI las agrupa en un solo badge).
  - **PENDIENTE**: commit del working tree (rebrand + limpieza) y arte final de logo/lema.

- **PASADA DE CALIDAD DE LA AUDITORÍA (2026-11-27): 47/47 pruebas en vivo PASS + fase
  estática**, contra el binario compilado con `-race` y datos en /tmp (script
  /tmp/pruebas_calidad_auditoria.py, ya eliminado; los datos reales intactos):
  - **Fase 0 estática**: `gofmt`/`go vet` limpios, 43 tests Go con `-race`, `pnpm lint`
    limpio, 26/26 tests FE, y el bundle embebido en web/dist contiene el panel.
  - **Fase 1 (36, contratos)**: catálogo 8+3 con etiqueta/color, temas tomados de
    /api/temas (crear exige tema válido del programa), visibilidad por rol (coordinador
    solo guías, ni con `accion=login` explícito; superadmin ve login+crear; instructor
    403; anónimo y token malformado 401), filtros usuario/acción exactos, mayúsculas,
    espacios `%20` y combinables, vacío es `[]` nunca null, envelope y páginas corta/
    fuera de rango, clamps (limit 0/-5/abc→50, 9999→500, page 0/-3→1), retrocompat
    `?limit=`, `page=MaxInt64` sin pánico (regresión del desborde), cuerpo >1 MiB → 400.
  - **Fase 2 (concurrencia)**: 30 crear paralelos → todos 201; auditoría 32 eventos
    (2 login + 30 crear), **JSONL con 32 líneas válidas 1:1 con lo servido**, latencia
    media de lectura 3.0 ms con `-race`.
  - **Fase 3 (integridad)**: SIGKILL en plena ráfaga de escrituras → todas las líneas
    del JSONL válidas (cero corruptas), reinicio sobre los mismos datos y el registro
    sirve todo intacto.
  - **Fase 4 (rate limit)**: 5 fallos de clave → 401 y bloqueo de cuenta (429 en el
    6.º intento aunque la clave sea correcta); los 5 `login_fallido` auditados y
    visibles SOLO para el superadmin.
  Hallazgos durante la pasada (todos del script de prueba, no del código): los títulos
  de guía deben ser temas del catálogo (usar /api/temas como fuente), y el binario
  `-race` tarda en arrancar en datos vírgenes por el seed bcrypt (sembrar cuentas una
  vez y reutilizar usuarios.json entre fases). OJO operativo: `pkill -x` no funciona
  con nombres de proceso >15 caracteres — usar `pkill -f "^/tmp/sena-api-..."`.

- **AUDITORÍA: VISIBILIDAD POR ROL (2026-11-27)**, decisión del usuario: la coordinación
  usa el panel como seguimiento académico (quién creó/aprobó/publicó) y NO necesita ver
  eventos de sesión. Regla en el servidor (no en la UI): el handler fija
  `FiltroAuditoria.SinSesion = !dominio.VeAuditoriaCompleta(rol)` — solo el
  superadministrador ve `login`, `login_fallido` y `logout` (ni con el filtro explícito
  `accion=login`); el JSONL del disco SIGUE registrando todo. Catálogo dividido en
  `/api/config`: `accionesAuditoria` (8 de guías) y `accionesSesion` (3 de sesión) —
  `EsAccionDeSesion` deriva del segundo (sin sets duplicados); el panel recibe
  `verSesiones={sesion.rol === 'superadmin'}` y usa un catálogo combinado para badges y
  opciones del filtro (coordinador: solo guías). El test TestAuditoria y
  TestAuditoriaFiltrosYPaginacion se adaptaron (el de paginación ahora consulta como
  superadmin, que ve los 6 eventos). **Verificado**: 43/43 tests Go con -race (nuevos:
  TestAuditoriaSesionesSoloParaSuperadmin, TestConsultarSinSesion; config assera 8+3),
  26/26 tests FE (nuevo: superadmin ve eventos de sesión y sus opciones), lint/gofmt/
  vet limpios, build en orden, y navegador real: coordinador ve solo el crear y su
  filtro no ofrece acciones de sesión; superadmin ve los logins (badge gris) y el crear
  (badge verde con detalle).

- **PANEL DE AUDITORÍA EN LA UI (2026-11-27)**: cierre del pendiente #1. Botón
  "📋 Auditoría" en el header SOLO con `permisos.auditoria` (coordinador/superadmin;
  estilo de contorno blanco `.btn-auditoria`, distinto del sólido "Cerrar sesión").
  Componente `PanelAuditoria` en App.jsx: modal ancho (860px, patrón VisorGuia,
  role="dialog") que consume `GET /api/auditoria` con el envelope nuevo — filtros
  usuario (texto con debounce 300 ms) y acción (select alimentado por el catálogo
  `accionesAuditoria` de /api/config), insignia coloreada por acción (reutiliza
  `Badge` con el catálogo), usuario, fecha formateada es-CO (helper `formatoFecha`
  con fallback si la fecha no parsea) y detalle; paginación con el mismo markup del
  dashboard y override CSS para los textos translúcidos sobre fondo blanco. Backend
  de soporte: constantes de dominio para TODAS las acciones (las literales sueltas
  de acceso.go/guias.go ahora usan `dominio.AccionLogin/LoginFallido/Logout/
  Devolver/Habilitar` e `AccionInhabilitar`) y `DefinicionAccionesAuditoria`
  (11 acciones con etiqueta y color) expuesto por /api/config como
  `accionesAuditoria`; el frontend no replica el catálogo. **Verificado**: 41/41
  tests Go con -race (assert nuevo en TestConfigEndpoint: 11 acciones con
  etiqueta/color), `pnpm lint` limpio, **25/25 tests FE** (21 previos + 4 nuevos:
  instructor sin botón, coordinador abre/ve/cierra, filtro por acción con page=1,
  paginación del panel con 15 registros → Página 2 de 2), build en orden (pnpm
  build → go build) y **navegador real**: login coordinador ve el botón y abre el
  panel con registro real (fecha es-CO), filtro deja el estado vacío y lo restaura
  al quitarlo, instructor (cmendoza) NO ve el botón. OJO RECURRENCIA: la directiva
  `//go:embed all:web/dist` de web.go VOLVIÓ A ESTAR PERDIDA (la limpieza de
  2026-11-27 anterior la borró; sin ella el binario compila y la UI da 404);
  restaurada con la advertencia reforzada en el propio archivo y limpiada una
  línea en blanco sobrante. Verificar siempre GET / tras compilar.

- **AUDITORÍA CON PAGINACIÓN Y FILTROS (2026-11-27)**: `GET /api/auditoria` ahora responde
  el mismo envelope que la lista de guías (`{registros, total, page, limit, totalPaginas}`,
  clave `registros` conservada) y acepta `usuario=`, `accion=`, `page=` (default 1) y
  `limit=` (default 50, acotado 1–500). Los filtros son exactos e insensibles a
  mayúsculas y se combinan; la página 1 trae los registros más recientes; el valor
  `registros` nunca es `null` (siempre `[]`). Cambios: tipos `FiltroAuditoria` y
  `ListaAuditoria` en `internal/dominio/auditoria.go` (nuevo); puerto `Auditoria`
  reemplazó `Ultimos(limit)` por `Consultar(filtro)`; el adaptador JSONL filtra y pagina
  en memoria (`paginaReciente` con guardas aritméticas); el caso de uso fija la política
  de clamp (page<1→1, limit<1→50, limit>500→500) igual que `Listar`; el handler parsea
  con `enteroEn`. Sin cambios de permisos (403 coordinador/superadmin solo), de
  escritura ni del resto de la API. **Verificado**: 41/41 tests con `-race` (25 API,
  5 dominio, 7 auditoríajsonl — paquete nuevo con cobertura, 3 respaldos, 1 cuentas),
  `go vet` y `gofmt` limpios, y smoke en vivo 15/15 PASS contra el binario (envelope,
  páginas corta/fuera de rango, filtros simples/combinados/mayúsculas/inexistentes,
  clamps, retrocompatibilidad, instructor 403, token inválido 401). El panel de UI
  para ver la auditoría sigue pendiente.
- **AUDITORÍA DE ANTIPATRONES (2026-11-27)** sobre el cambio anterior: halló y corrigió
  un **desborde entero que causaba pánico** (el cliente recibía conexión rota, no un
  error JSON) al pedir `page=9223372036854775807` (MaxInt64, que Atoi acepta): el
  cálculo `(page-1)*limit` se hacía sin acotar page al rango y el producto desbordaba
  a negativo. Afectaba al NUEVO `/api/auditoria` (`paginaReciente`: index out of
  range) Y al PREEXISTENTE `/api/paginas` (`Listar`: slice bounds out of range
  [:-12]). Corrección en ambos: page sale del rango antes de multiplicar (ventana
  vacía si page > totalPaginas) y el techo de páginas se calcula como
  (total-1)/limit+1 sin desborde; tests de regresión en los dos niveles (unit y
  integración con page=MaxInt → 200 vacío) y repro en vivo verificado (200 + JSON).
  Menor: el test de integración de auditoría dejó de repetir la petición dentro del
  `t.Fatalf` (doble llamada). Revisados sin acción: clamp en dos capas (política en
  el caso de uso, guardas aritméticas en el adaptador — intencional), carga completa
  del JSONL por consulta (trade-off de escala demo, preexistente), envelope armado a
  mano en el handler (patrón de /api/paginas). Pendiente menor ya documentado sin
  cambiar: mensaje de "estado inválido" menciona 3 estados.

- **LIMPIEZA DE CÓDIGO Y CLARIDAD (2026-11-27)**: se hicieron más descriptivos los nombres
  de variables y receptores en aplicación, dominio, autenticación, consultas, sesiones y
  limitador (`servicio`, `usuario`, `guia`, `cuenta`, `sesionesActivas`, etc.).
  `RepoCuentas` dejó de repetir recorridos mediante el auxiliar `indiceCuenta`; las rutas
  HTTP reutilizan helpers para decodificar JSON, responder guías y traducir errores.
  Los helpers de integración se movieron a `api_test_helpers_test.go` y `api_test.go` quedó
  organizado por secciones temáticas. `web.go` quedó formateado con `gofmt`.
- **VERIFICACIÓN DE LA LIMPIEZA (2026-11-27)**: `gofmt` no deja archivos pendientes,
  `go vet ./...` no reporta problemas y `go test ./...` pasa en todos los paquetes,
  incluidos los tests HTTP de API, almacenamiento JSON y respaldos. No se modificaron
  rutas, contratos JSON, permisos, sesiones, auditoría ni cuentas demo.

- **PASADA DE CALIDAD (2026-11-20): 30/30 pruebas en vivo PASS** contra el binario
  compilado con `-race` (script en /tmp/pruebas_calidad.py, datos en /tmp — los reales
  intactos): flujo completo, seguridad (8 rutas anónimo→401, roles→403 por matriz,
  Authorization malformado, CORS por origen, sin enumeración de usuarios, login con
  mayúsculas/espacios), robustez (JSON malformado/cuerpo vacío/tipos incorrectos→400,
  validaciones de dominio, etiquetas null→[] y vacías filtradas, paginación acotada,
  cuerpo 2 MB→400), concurrencia (30 PUT paralelos; **20 aprobar paralelos → exactamente
  1 gana y 19 reciben 403** — TOCTOU verificado en vivo; 20 publicar igual; 50 lecturas),
  integridad (**SIGKILL durante ráfaga de escrituras → archivo siempre JSON válido**),
  rate limit (5 fallos → bloqueo de cuenta 429), rendimiento (2 ms/lectura promedio con
  -race) y **cero advertencias DATA RACE** en todo el log. `go test -race ./...` OK.
  Hallazgos corregidos en la pasada: (1) **cuerpos sin límite** → `http.MaxBytesReader`
  con `api.LimiteCuerpo`/`TamanoMaximoCuerpo` (1 MiB) en main + test
  `TestCuerpoGrandeRechazado`; (2) **etiquetas vacías se guardaban** → `Guia.Normalizar`
  ahora recorta y filtra vacías (unit test actualizado). Pendiente menor documentado:
  el mensaje de "estado inválido" aún menciona 3 estados (acepta 4).
- **REFACTOR HEXAGONAL aplicado (2026-11-20)**: el backend pasó de un package main
  plano a `internal/{dominio,puertos,aplicacion,adaptadores/{entrada/api,salida/*}}`.
  Contrato HTTP, JSON, códigos y mensajes **idénticos** (verificado con los mismos
  tests de integración, cuyas aserciones no se tocaron, y smoke curl). `Pagina` →
  `Guia` (JSON sin cambios); `go vet` limpio; SIGTERM graceful verificado; FE 17/17 sin cambios.
- Backend: `go test ./...` → **33 tests OK** (24 API + 5 dominio + 1 almacenamiento de cuentas +
  3 respaldos). Incluyen el flujo completo
  (crear→aprobar→publicar→devolver con comentario→reenviar y comentario limpiado),
  matriz actualizada (coordinador no crea/edita/elimina; superadmin elimina),
  devolver sin comentario → 400, publicar solo instructor/aprobada/propia, y los de
  robustez previos (atómica, TOCTOU, etiquetas, IDs, migración, XFF).
- Frontend: `pnpm lint` sin errores; `pnpm test` → **35/35 OK** (login, matriz por rol,
  asistente por momentos completo con momentos adicionales y validación de contenido,
  rechazo con comentario visible en tarjeta, aprobación, paginación, toast, Badge, y los
  4 del visor: documento desde tarjeta con autorNombre correcto, window.print del botón
  PDF, comentario de devolución en borrador, cierre del diálogo).
- **Visor GFPI-F-135 en navegador (2026-11-20)**: coordinador ve "Ver" en las 9 tarjetas y
  abre la guía en revisión con el documento completo; "Instructor responsable" muestra al
  AUTOR (no a quien consulta); guía devuelta muestra la caja del comentario encima del
  documento; instructor (cmendoza) ve 9 "Ver" + solo sus 2 "Editar"; `CSS.supports` confirma
  soporte de `:has()` para el CSS de impresión. OJO: al probar, un binario viejo seguía en
  el :8080 sirviendo el bundle anterior — matarlo y relanzar antes de verificar.
- Binario único verificado con curl (2026-11-20): coordinador crea → 403 "solo los
  instructores pueden crear guías"; instructor crea con 4 momentos → 201; publicar sin
  aprobación → 403; aprobar → aprobada; coordinador publica → 403; instructor publica →
  publicada; devolver sin comentario → 400, con comentario → borrador+comentario;
  reenviar a revisión limpia el comentario; superadmin DELETE → 204. **OJO: se detectó
  y corrigió que al limpiar comentarios (mañana 2026-11-20) se borró la directiva
  `//go:embed all:web/dist` de web.go → el binario compilaba pero la UI daba 404;
  restaurada con nota de advertencia.**
- **Navegador (flujo completo visual, 2026-11-20)**: login instructor → "＋ Nueva guía" →
  asistente 6 pasos (identificación con responsable solo lectura, 4 momentos, vista
  previa GFPI-F-135) → guardar borrador → tarjeta nueva; coordinador sin botón crear,
  Aprobar/Rechazar en revisión (3), Devolver en publicadas (2); rechazo con comentario
  obligatorio → tarjeta muestra "Devuelta por la coordinación: …"; aprobar → badge
  Aprobada; el dueño ve Publicar → publica → Publicada. Apagado graceful SIGTERM OK.
- Datos reales tras las pruebas de navegador: se creó "Diseño y Construcción de Bases de
  Datos" (cmendoza, borrador, 4 momentos), pg-3 "Redes y Conectividad" quedó en borrador
  con comentario de prueba, y una "Programación Orientada a Objetos" de jpalacios quedó
  publicada. Son datos de demostración: revertibles desde la propia UI.

## Auditoría de antipatrones: LO PENDIENTE (siguiente paso natural)

**Corregidos en la pasada del 2026-12-01**: navegación ligada al primer render y estado
global mutable de permisos; duplicación de credenciales demo en el bundle; temporizadores
de toast sin cleanup; truncamiento del dashboard al primer máximo de 100; `panic` de
bcrypt; error de `crypto/rand` ignorado al generar sesiones; mapas/slices mutables del
dominio expuestos; mutación de refs durante render y heurística de accesibilidad basada
en HTML/clases. Hay pruebas nuevas para los errores de hash/entropía, copias de catálogos
y permisos, y recuperación del dashboard con más de 100 guías.

Ya corregidos: bypass de inhabilitada vía PUT, reasignación de autor, autorización
dispersa → matriz+middleware, duplicación FE/BE → /api/config, eslint-disable →
useCallback, toast timers → ref, sin paginación → envelope+UI, deploy 2 procesos →
go:embed, seguridad → bcrypt/sesiones/CORS/rate limit/auditoría, fondos fotográficos,
**ROBUSTEZ (2026-11-19): escritura atómica, TOCTOU con ActualizarSi, identidad por
usuario + autorNombre + migración, etiquetas nunca null, IDs crypto/rand, timeouts +
graceful shutdown, X-Forwarded-For con -proxy**, y **FLUJO DE GUÍAS GFPI-F-135
(2026-11-20): coordinación solo aprueba/rechaza con comentario obligatorio; publicar
exclusivo del instructor y solo desde aprobada (estado nuevo); asistente por secciones
con momentos extensibles y vista previa; comentario de devolución en la tarjeta;
"＋ Nueva guía"; superadmin elimina**, y **ARQUITECTURA HEXAGONAL (2026-11-20):
backend reorganizado en internal/{dominio,puertos,aplicacion,adaptadores} — el
compilador protege la dirección de dependencias; Pagina→Guia con JSON idéntico;
costo bcrypt inyectado por constructor (adiós var global); los casos de uso
orquestan y auditan; el adaptador HTTP es delgado y mapea errores → códigos;
GLOSARIO.md reescrito como guía de lectura de la arquitectura**, **LIMPIEZA DE CÓDIGO
(2026-11-27): nombres descriptivos, helpers reutilizables, menos recorridos repetidos,
tests organizados y formato uniforme**, y **VISOR GFPI-F-135
(2026-11-20): botón "Ver" en todas las tarjetas para cualquier rol — la coordinación ya
no aprueba a ciegas; modal con el documento completo reutilizando VistaPreviaGuia
(instructorNombre como prop) y exportación a PDF por window.print + @media print sin
dependencias nuevas; comentario de devolución dentro del visor, fuera del papel**.

**Pendientes (por prioridad):**
1. ✅ COMPLETADO (2026-11-27): panel de auditoría en la interfaz con paginación y
   filtros por usuario/acción (endpoint + UI; catálogo de acciones vía /api/config).
2. Siguiente revisión de deuda: pruebas unitarias aisladas de `aplicacion` con fakes;
   reducir N+1 de resolución de autores/usuarios; evitar copiar y ordenar guías varias
   veces en una misma consulta; revisar reglas de visibilidad de auditoría en el handler
   HTTP y la orquestación de migraciones/cambio de clave desde `main.go`.
3. Opcional: endpoint de cambio de clave para el propio usuario; notificación "in-app"
   al instructor cuando la coordinación devuelve su guía (hoy se ve al recargar o al
   abrir el visor); exportación PDF alternativa al diálogo de impresión.

## Ubicación de los archivos

- Copia de trabajo del usuario: `/home/senafactory/Documentos/Guias Pedagogicas/sena-pedagogica/`
- RECAP.md en esa misma carpeta (este documento).

## Notas de entorno

- pnpm 11.25.0, Node v24, Go 1.26; **go.sum existe desde ahora** (golang.org/x/crypto v0.59.0).
- Next dev sirve en :3099 (puerto del estándar UI); `.env.development` fija
  `NEXT_PUBLIC_API_BASE_URL=http://localhost:8080` y el backend arranca con
  `-cors http://localhost:3099` para ese origen. En producción (export embebido)
  la API es del mismo origen y no hay CORS.
- El `pnpm-workspace.yaml` (packages: [tests] + allowBuilds) es OBLIGATORIO o esbuild
  no compila su binario. Las deps de test viven en `frontend/tests/package.json`:
  el stack-manifest del estándar audita solo `frontend/package.json` (AP-NXT-03).
- `web.go` resuelve `<ruta>/index.html` del export estático (fs.ValidPath rechaza la
  barra final) y aplica cache eterna a `_next/static/` además de `assets/`.
- ESLint: `next lint` con `.eslintrc.json` del estándar (0 errores/advertencias).
- Gate del estándar UI verificado: `check-ap-compliance` 100/100 APPROVED (32/32 detectores
  estáticos, 0 fallos runtime en 6 rutas) tras limpiar `out/` (el validador escanea
  el árbol: no dejar artefactos de build en el proyecto).
- La suite vitest (36 tests) vive en `frontend/tests/` con mocks de `next/navigation`
  en `tests/src/setup.jsx`; correr con `pnpm test` desde `frontend/`.
- Las claves demo vuelven a ser la compartida `sena2026` (decisión del usuario);
  los hash bcrypt viven en `data/usuarios.json` (se regeneró al cambiar el esquema).
- La migración de identidad (nombre→usuario) corre idempotente en cada arranque;
  respaldo previo a la primera migración en `/tmp/respaldo-paginas-antes-migracion.json`.
- El flujo del modal del FE: `autoresPermitidos` usa `{usuario, nombre}` (el instructor
  no coordinador solo puede asignarse a sí mismo vía `sesion.usuario`); hay un fallback
  de `<option>` para autores que no estén en el catálogo (datos no migrados).
- Detrás de un proxy real, arrancar con `-proxy` para respetar X-Forwarded-For.
