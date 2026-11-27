# Paginación y filtros en GET /api/auditoria + pruebas de calidad (solo backend)

## Contexto

Pendiente #1 del RECAP, primera mitad: el endpoint `GET /api/auditoria` hoy solo acepta `?limit=` (default 50, máx 500) y responde `{"registros": [...]}` sin metadatos ni filtros. Se le añade **paginación con envelope** (mismo patrón que `GET /api/paginas`) y **filtros por usuario y acción**. El frontend no consume este endpoint todavía, así que no hay cambios en React ni riesgo de romper la UI. El panel de UI queda pospuesto.

## Cambios

1. **`internal/dominio/auditoria.go` (nuevo)** — tipos del núcleo:
   - `FiltroAuditoria{Usuario, Accion string; Page, Limit int}`
   - `ListaAuditoria{Registros []RegistroAuditoria; Total, Page, Limit, TotalPaginas int}`
2. **`internal/puertos/puertos.go`** — puerto `Auditoria`: reemplazar `Ultimos(limit int)` por `Consultar(filtro dominio.FiltroAuditoria) dominio.ListaAuditoria` (grep confirma que `Ultimos` solo lo usa la cadena de auditoría).
3. **`internal/adaptadores/salida/auditoriajsonl/auditoria.go`** — `Consultar`: reutiliza el escaneo del JSONL, filtra por usuario/acción cuando no están vacíos (comparación exacta sin distinguir mayúsculas/minúsculas), calcula `total`, ordena más recientes primero y extrae la ventana de la página.
4. **`internal/aplicacion/consulta.go`** — `RegistrosAuditoria(filtro)` aplica clamp como el precedent `ServicioGuias.Listar`: page<1→1, limit<1→50, limit>500→500.
5. **`internal/adaptadores/entrada/api/servidor.go`** — handler de `GET /api/auditoria`: parsea `usuario`, `accion`, `page` (default 1), `limit` (default 50) con el helper existente `enteroEn`; responde envelope `{"registros": [...], "total", "page", "limit", "totalPaginas"}`. Middleware `exigePermiso` (403) sin cambios.

## Pruebas de calidad

6. **`api_test.go`** — nuevo `TestAuditoriaFiltrosYPaginacion` sobre el servidor de prueba (helpers existentes `nuevoServidor`/`login`/`obtenerJSON`):
   - envelope completo correcto (total/page/limit/totalPaginas) con `limit=2` y varios registros
   - filtro por acción exacto; filtro por usuario exacto; combinación de ambos
   - filtros insensibles a mayúsculas
   - página fuera de rango → `registros` vacío con `total` intacto
   - valores inválidos clampeados (page=0, limit=0, limit=9999)
   - retrocompatibilidad: `?limit=N` sin nuevos params sigue respondiendo los N más recientes
   - `TestAuditoria` existente sigue pasando (la clave `registros` se conserva)
7. **`auditoriajsonl/auditoria_test.go` (nuevo)** — unit tests del adaptador (hoy sin cobertura): escribir registros variados y verificar filtrado, orden más-recientes-primero, ventana de página y total.

## Verificación

1. `go test ./...` (33 existentes + nuevos), `go vet ./...`, `gofmt -l .` limpio.
2. Smoke en vivo con curl: binario con directorio de datos temporal, login coordinador → variantes de query (`accion=`, `usuario=`, `page=`, `limit=`, combinados), instructor → 403.
3. Actualizar RECAP.md con el resultado (el panel de UI queda como pendiente explícito).