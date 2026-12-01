/**
 * ============================================================================
 * CAPA DE SERVICIOS: Cliente HTTP de la API REST del backend Go
 * ============================================================================
 * fetch() nativo (axios está prohibido por el stack-manifest del estándar). El backend es la única fuente de verdad: los nombres de campos y
 * payloads son el contrato REST intacto — no alterar.
 *
 * Base URL: NEXT_PUBLIC_API_BASE_URL (vacío = mismo origen en producción,
 * http://localhost:8080 en desarrollo con `next dev` en el puerto 3099).
 */

const BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "";

/**
 * Petición JSON con token Bearer opcional. Los errores 4xx/5xx se lanzan como
 * Error con `status`, usando el mensaje que el backend entrega en { error }.
 * Un fallo de red (backend caído, CORS, DNS) se traduce a un mensaje accionable
 * en lugar del críptico "Failed to fetch" del navegador.
 */
export async function api(path, options = {}, token = null) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(`${BASE}${path}`, { ...options, headers });
  } catch {
    const destino = BASE || "el mismo origen";
    const error = new Error(
      `No se pudo conectar con el servidor (${destino}). Verifica que el backend esté corriendo.`,
    );
    error.network = true;
    throw error;
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const err = new Error(body.error || `Error ${res.status}`);
    err.status = res.status;
    throw err;
  }
  if (res.status === 204) return null;
  return res.json();
}

// ---------------------------------------------------------------------------
// Acceso (Sesiones: POST /api/login, POST /api/logout, GET /api/me)
// ---------------------------------------------------------------------------

export function iniciarSesion(usuario, clave) {
  return api("/api/login", { method: "POST", body: JSON.stringify({ usuario, clave }) });
}

export function cerrarSesionRemota(token) {
  return api("/api/logout", { method: "POST" }, token);
}

export function quienSoy(token) {
  return api("/api/me", {}, token);
}

// ---------------------------------------------------------------------------
// Configuración compartida y catálogos (backend = única fuente de verdad)
// ---------------------------------------------------------------------------

export function obtenerConfig() {
  return api("/api/config");
}

export function obtenerTemas() {
  return api("/api/temas");
}

// ---------------------------------------------------------------------------
// Guías pedagógicas (GET/POST /api/paginas, GET/PUT/DELETE /api/paginas/{id})
// ---------------------------------------------------------------------------

/**
 * Listado paginado del backend. Parámetros: q, estado, page, limit (máx 100).
 * Devuelve { paginas, total, totalPaginas }.
 */
export function listarGuias({ q = "", estado = "", page = 1, limit = 100 } = {}) {
  const params = new URLSearchParams();
  if (q.trim()) params.set("q", q.trim());
  if (estado) params.set("estado", estado);
  params.set("page", String(page));
  params.set("limit", String(limit));
  return api(`/api/paginas?${params}`);
}

/** Reúne todas las páginas del listado sin imponer un tope de registros. */
export async function listarTodasGuias() {
  const primera = await listarGuias({ page: 1 });
  const paginas = [...(primera.paginas ?? [])];
  const totalPaginas = Math.max(1, primera.totalPaginas || 1);
  const limite = primera.limit || 100;

  for (let page = 2; page <= totalPaginas; page += 1) {
    const respuesta = await listarGuias({ page, limit: limite });
    paginas.push(...(respuesta.paginas ?? []));
  }

  return paginas;
}

/** Detalle de una guía (ruta pública del backend). */
export function obtenerGuia(id) {
  return api(`/api/paginas/${id}`);
}

/**
 * Crea o edita una guía. `datos` conserva exactamente los nombres de campo del
 * contrato POST/PUT: titulo, descripcion, programa, contenido, autor, estado,
 * etiquetas[], momentos[{nombre, contenido}].
 */
export function crearGuia(datos, token) {
  return api("/api/paginas", { method: "POST", body: JSON.stringify(datos) }, token);
}

export function editarGuia(id, datos, token) {
  return api(`/api/paginas/${id}`, { method: "PUT", body: JSON.stringify(datos) }, token);
}

// ---------------------------------------------------------------------------
// Flujo de publicación (borrador → revisión → aprobada → publicada)
// ---------------------------------------------------------------------------

export function aprobarGuia(id, token) {
  return api(`/api/paginas/${id}/aprobar`, { method: "POST" }, token);
}

/** La coordinación devuelve la guía a borrador con un comentario obligatorio. */
export function devolverGuia(id, comentario, token) {
  return api(
    `/api/paginas/${id}/devolver`,
    { method: "POST", body: JSON.stringify({ comentario }) },
    token,
  );
}

export function publicarGuia(id, token) {
  return api(`/api/paginas/${id}/publicar`, { method: "POST" }, token);
}

export function inhabilitarGuia(id, inhabilitada, token) {
  return api(
    `/api/paginas/${id}/inhabilitar`,
    { method: "POST", body: JSON.stringify({ inhabilitada }) },
    token,
  );
}

export function eliminarGuia(id, token) {
  return api(`/api/paginas/${id}`, { method: "DELETE" }, token);
}

// ---------------------------------------------------------------------------
// Analítica y auditoría
// ---------------------------------------------------------------------------

/** { total, porEstado: {}, porPrograma: {} } para KPIs y gráficas. */
export function obtenerStats() {
  return api("/api/stats");
}

/**
 * Registro de auditoría (permiso "auditoria"). Parámetros: usuario, accion,
 * page, limit (máx 500). Devuelve { registros, total, totalPaginas }.
 */
export function listarAuditoria({ usuario = "", accion = "", page = 1, limit = 12 } = {}, token) {
  const params = new URLSearchParams();
  if (usuario.trim()) params.set("usuario", usuario.trim());
  if (accion) params.set("accion", accion);
  params.set("page", String(page));
  params.set("limit", String(limit));
  return api(`/api/auditoria?${params}`, {}, token);
}

// ---------------------------------------------------------------------------
// Utilidades de formato (es-CO + tabular-nums según el estándar)
// ---------------------------------------------------------------------------

/**
 * Formato legible para fechas RFC3339 del registro de auditoría y de las
 * guías (es-CO, con hora). Si no se puede parsear, se muestra tal cual.
 */
export function formatoFecha(rfc3339) {
  const fecha = new Date(rfc3339);
  return Number.isNaN(fecha.getTime())
    ? rfc3339
    : fecha.toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" });
}
