import { vi } from "vitest";

// ---------------------------------------------------------------------------
// Backend fake: implementa la API del servidor Go en memoria sobre fetch
// mockeado (login, config, catálogos, paginación y mutaciones). Es el mismo
// contrato de la suite original, con el detalle de GET /api/paginas/{id}
// (ruta pública que usa la página de detalle del visor).
// ---------------------------------------------------------------------------

export const CONFIG = {
  estados: {
    borrador: { label: "Borrador", color: "#b0b8c4" },
    revision: { label: "En revisión", color: "#ff9d2e" },
    aprobada: { label: "Aprobada", color: "#00a3af" },
    publicada: { label: "Publicada", color: "#39a900" },
  },
  roles: {
    superadmin: "Superadministrador",
    coordinador: "Coordinación Académica",
    instructor: "Instructor",
  },
  momentos: [
    { nombre: "Reflexión inicial", descripcion: "Saberes previos y motivación." },
    { nombre: "Contextualización", descripcion: "Conocimientos necesarios." },
    { nombre: "Apropiación del conocimiento", descripcion: "Práctica y construcción." },
    { nombre: "Transferencia del conocimiento", descripcion: "Aplicación al proyecto." },
  ],
  accionesAuditoria: {
    crear: { label: "Creó una guía", color: "#39a900" },
    editar: { label: "Editó una guía", color: "#00a3af" },
    aprobar: { label: "Aprobó una guía", color: "#00a3af" },
    devolver: { label: "Devolvió una guía", color: "#ff9d2e" },
    publicar: { label: "Publicó una guía", color: "#39a900" },
    inhabilitar: { label: "Inhabilitó una guía", color: "#d9534f" },
    habilitar: { label: "Habilitó una guía", color: "#39a900" },
    eliminar: { label: "Eliminó una guía", color: "#d9534f" },
  },
  accionesSesion: {
    login: { label: "Inició sesión", color: "#b0b8c4" },
    login_fallido: { label: "Login fallido", color: "#d9534f" },
    logout: { label: "Cerró sesión", color: "#b0b8c4" },
  },
  demo: {
    clave: "sena2026",
    cuentas: [
      { usuario: "superadmin", rol: "superadmin" },
      { usuario: "coordinador", rol: "coordinador" },
      { usuario: "cmendoza", rol: "instructor" },
    ],
  },
}

// Fila de la matriz de permisos por rol (idéntica a matrizPermisos del Go):
// la coordinación aprueba o rechaza y consulta la auditoría; publicar es del
// instructor; el superadmin inhabilita, elimina y también consulta.
export const PERMISOS = {
  superadmin: { inhabilitar: true, eliminar: true, auditoria: true },
  coordinador: { aprobar: true, auditoria: true },
  instructor: { crear: true, editar: true, publicar: true },
}

export const USUARIOS = {
  superadmin: { nombre: "Superadministrador", rol: "superadmin" },
  coordinador: { nombre: "Coordinación Académica", rol: "coordinador" },
  cmendoza: { nombre: "Instructor Carlos Mendoza", rol: "instructor" },
}

export function pagina(over = {}) {
  return {
    id: "pg-x",
    titulo: "Fundamentos de Programación",
    descripcion: "Una guía de ejemplo",
    programa: "ADSO",
    autor: "cmendoza",
    autorNombre: "Instructor Carlos Mendoza",
    estado: "borrador",
    etiquetas: [],
    momentos: [],
    comentario: "",
    inhabilitada: false,
    createdAt: "2026-11-27T09:00:00Z",
    updatedAt: "2026-11-27T09:00:00Z",
    ...over,
  }
}

export const PAGINAS_BASE = [
  pagina({ id: "pg-1", estado: "publicada" }),
  pagina({
    id: "pg-2",
    titulo: "Didáctica por Momentos Pedagógicos",
    autor: "arestrepo",
    autorNombre: "Instructora Ana Restrepo",
    estado: "publicada",
    inhabilitada: true,
  }),
  pagina({
    id: "pg-3",
    titulo: "Redes y Conectividad",
    autor: "jpalacios",
    autorNombre: "Instructor Jorge Palacios",
    estado: "revision",
  }),
]

export function generarPaginas(n) {
  const estados = ["publicada", "revision", "borrador"]
  return Array.from({ length: n }, (_, i) =>
    pagina({ id: `pg-x${i}`, titulo: `Guía de prueba ${i + 1}`, estado: estados[i % 3] }),
  )
}

// Registros de auditoría en orden cronológico (el más reciente, al final).
export const REGISTROS_BASE = [
  { fecha: "2026-11-27T09:00:00Z", usuario: "cmendoza", rol: "instructor", accion: "crear", detalle: "Fundamentos de Programación" },
  { fecha: "2026-11-27T09:05:00Z", usuario: "coordinador", rol: "coordinador", accion: "aprobar", detalle: "Fundamentos de Programación" },
  { fecha: "2026-11-27T09:10:00Z", usuario: "cmendoza", rol: "instructor", accion: "publicar", detalle: "Fundamentos de Programación" },
  { fecha: "2026-11-27T09:15:00Z", usuario: "coordinador", rol: "coordinador", accion: "login", detalle: "" },
  { fecha: "2026-11-27T09:20:00Z", usuario: "jpalacios", rol: "instructor", accion: "login_fallido", detalle: "" },
]

export function generarRegistros(n) {
  return Array.from({ length: n }, (_, i) => ({
    fecha: `2026-11-27T09:${String(i).padStart(2, "0")}:00Z`,
    usuario: i % 2 ? "coordinador" : "cmendoza",
    rol: i % 2 ? "coordinador" : "instructor",
    accion: "editar",
    detalle: `Guía de prueba ${i + 1}`,
  }))
}

export function montarBackend({ paginas = PAGINAS_BASE, auditoria = REGISTROS_BASE, claveFallida = false } = {}) {
  const estado = {
    paginas: paginas.map((p) => ({ ...p, etiquetas: [...p.etiquetas], momentos: [...p.momentos] })),
    auditoria: auditoria.map((r) => ({ ...r })),
    siguienteId: 100,
  }
  const sesiones = new Map() // token -> usuario
  const resp = (status, body) => ({ ok: status < 400, status, json: () => Promise.resolve(body) })

  const fetchMock = vi.fn(async (ruta, opciones = {}) => {
    const url = new URL(ruta, "http://localhost")
    const path = url.pathname
    const metodo = opciones.method ?? "GET"

    if (path === "/api/login") {
      const { usuario, clave } = JSON.parse(opciones.body)
      const u = USUARIOS[usuario]
      if (!u || claveFallida || clave !== "sena2026") {
        return resp(401, { error: "usuario o contraseña incorrectos" })
      }
      const token = `tok-${usuario}`
      sesiones.set(token, usuario)
      return resp(200, { token, usuario, nombre: u.nombre, rol: u.rol, permisos: PERMISOS[u.rol] })
    }

    if (path === "/api/config") return resp(200, CONFIG)
    if (path === "/api/temas") {
      return resp(200, {
        programas: ["ADSO"],
        temas: { ADSO: ["Fundamentos de Programación", "Programación Orientada a Objetos"] },
      })
    }

    // Endpoints autenticados a partir de aquí.
    const token = String(opciones.headers?.Authorization ?? "").replace("Bearer ", "")
    const usuarioActual = sesiones.get(token)

    if (path === "/api/me") {
      if (!usuarioActual) return resp(401, { error: "sesión expirada, inicia sesión de nuevo" })
      const u = USUARIOS[usuarioActual]
      return resp(200, { usuario: usuarioActual, nombre: u.nombre, rol: u.rol, permisos: PERMISOS[u.rol] })
    }
    if (path === "/api/logout") return resp(204, null)

    if (path === "/api/stats") {
      const porEstado = {}
      for (const p of estado.paginas) porEstado[p.estado] = (porEstado[p.estado] ?? 0) + 1
      return resp(200, { total: estado.paginas.length, porEstado, porPrograma: {} })
    }

    if (path === "/api/paginas" && metodo === "GET") {
      const q = (url.searchParams.get("q") ?? "").toLowerCase()
      const filtroEstado = url.searchParams.get("estado") ?? ""
      const filtradas = estado.paginas.filter((p) => {
        if (filtroEstado && p.estado !== filtroEstado) return false
        if (q && !`${p.titulo} ${p.descripcion} ${(p.etiquetas ?? []).join(" ")}`.toLowerCase().includes(q)) return false
        return true
      })
      const total = filtradas.length
      let page = Number(url.searchParams.get("page") ?? 1)
      let limit = Number(url.searchParams.get("limit") ?? 12)
      if (!Number.isFinite(page) || page < 1) page = 1
      if (!Number.isFinite(limit) || limit < 1) limit = 12
      if (limit > 100) limit = 100
      const inicio = Math.min((page - 1) * limit, total)
      const fin = Math.min(inicio + limit, total)
      return resp(200, {
        paginas: filtradas.slice(inicio, fin),
        total,
        page,
        limit,
        totalPaginas: Math.ceil(total / limit),
      })
    }

    // Detalle público (ruta sin exigeSesion en el servidor Go): la usa el
    // visor de la página de detalle.
    const matchDetalle = path.match(/^\/api\/paginas\/([^/]+)$/)
    if (matchDetalle && metodo === "GET") {
      const p = estado.paginas.find((x) => x.id === matchDetalle[1])
      if (!p) return resp(404, { error: "página no encontrada" })
      return resp(200, p)
    }

    if (!usuarioActual) return resp(401, { error: "debes iniciar sesión" })
    const u = { ...USUARIOS[usuarioActual], permisos: PERMISOS[USUARIOS[usuarioActual].rol] }

    // Registro de auditoría: exige el permiso, oculta los eventos de sesión
    // para quien no sea superadmin (misma regla que el servidor Go), respeta
    // los filtros de usuario/acción y pagina desde el final (más recientes
    // primero).
    if (path === "/api/auditoria") {
      if (!u.permisos.auditoria) {
        return resp(403, { error: "solo la coordinación académica o el superadministrador pueden consultar la auditoría" })
      }
      const eventosSesion = ["login", "login_fallido", "logout"]
      const visibles = usuarioActual === "superadmin"
        ? estado.auditoria
        : estado.auditoria.filter((r) => !eventosSesion.includes(r.accion))
      const usuarioFiltro = (url.searchParams.get("usuario") ?? "").toLowerCase()
      const accionFiltro = url.searchParams.get("accion") ?? ""
      const filtrados = visibles.filter((r) => {
        if (usuarioFiltro && r.usuario.toLowerCase() !== usuarioFiltro) return false
        if (accionFiltro && r.accion !== accionFiltro) return false
        return true
      })
      const total = filtrados.length
      let page = Number(url.searchParams.get("page") ?? 1)
      let limit = Number(url.searchParams.get("limit") ?? 50)
      if (!Number.isFinite(page) || page < 1) page = 1
      if (!Number.isFinite(limit) || limit < 1) limit = 50
      const fin = Math.max(total - (page - 1) * limit, 0)
      const inicio = Math.max(fin - limit, 0)
      return resp(200, {
        registros: filtrados.slice(inicio, fin).reverse(),
        total,
        page,
        limit,
        totalPaginas: Math.ceil(total / limit),
      })
    }

    if (path === "/api/paginas" && metodo === "POST") {
      if (!u.permisos.crear) return resp(403, { error: "solo los instructores pueden crear guías" })
      const datos = JSON.parse(opciones.body)
      const creada = pagina({ ...datos, id: `pg-${estado.siguienteId++}` })
      estado.paginas.unshift(creada)
      return resp(201, creada)
    }

    const match = path.match(/^\/api\/paginas\/([^/]+)(\/inhabilitar|\/aprobar|\/devolver|\/publicar)?$/)
    if (match) {
      const [, id, accion] = match
      const p = estado.paginas.find((x) => x.id === id)
      if (!p) return resp(404, { error: "página no encontrada" })

      if (!accion && metodo === "GET") return resp(200, p) // detalle público (visor)

      if (accion === "/inhabilitar") {
        if (!u.permisos.inhabilitar) return resp(403, { error: "solo el superadministrador puede inhabilitar o habilitar guías" })
        p.inhabilitada = JSON.parse(opciones.body).inhabilitada
        return resp(200, p)
      }
      if (accion === "/aprobar") {
        if (!u.permisos.aprobar) return resp(403, { error: "solo la coordinación académica puede aprobar o rechazar guías" })
        if (p.estado !== "revision") return resp(403, { error: "solo se pueden aprobar guías enviadas a revisión" })
        p.estado = "aprobada"
        p.comentario = ""
        return resp(200, p)
      }
      if (accion === "/devolver") {
        if (!u.permisos.aprobar) return resp(403, { error: "solo la coordinación académica puede aprobar o rechazar guías" })
        const comentario = JSON.parse(opciones.body).comentario
        if (!comentario?.trim()) return resp(400, { error: "el comentario de rechazo es obligatorio" })
        if (p.estado === "borrador") return resp(403, { error: "la guía ya está en borrador con el instructor" })
        p.estado = "borrador"
        p.comentario = comentario.trim()
        return resp(200, p)
      }
      if (accion === "/publicar") {
        if (!u.permisos.publicar) return resp(403, { error: "solo el instructor responsable puede publicar su guía" })
        if (p.autor !== usuarioActual) return resp(403, { error: "solo puedes publicar tus propias guías" })
        if (p.estado !== "aprobada") return resp(403, { error: "solo se pueden publicar guías aprobadas por la coordinación" })
        p.estado = "publicada"
        p.comentario = ""
        return resp(200, p)
      }
      if (metodo === "PUT") {
        if (!u.permisos.editar) return resp(403, { error: "solo los instructores pueden editar sus propias guías" })
        Object.assign(p, JSON.parse(opciones.body))
        return resp(200, p)
      }
      if (metodo === "DELETE") {
        if (!u.permisos.eliminar) return resp(403, { error: "solo el superadministrador puede eliminar guías" })
        estado.paginas = estado.paginas.filter((x) => x.id !== id)
        return resp(204, null)
      }
    }

    return resp(404, { error: "ruta desconocida" })
  })

  return { fetchMock, estado, sesiones }
}
