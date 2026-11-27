import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App, { Badge } from './App'

// ---------------------------------------------------------------------------
// Backend fake: implementa la API del servidor Go en memoria sobre fetch
// mockeado (login, config, catálogos, paginación y mutaciones).
// ---------------------------------------------------------------------------

const CONFIG = {
  estados: {
    borrador: { label: 'Borrador', color: '#b0b8c4' },
    revision: { label: 'En revisión', color: '#ff9d2e' },
    aprobada: { label: 'Aprobada', color: '#00a3af' },
    publicada: { label: 'Publicada', color: '#39a900' },
  },
  roles: {
    superadmin: 'Superadministrador',
    coordinador: 'Coordinación Académica',
    instructor: 'Instructor',
  },
  momentos: [
    { nombre: 'Reflexión inicial', descripcion: 'Saberes previos y motivación.' },
    { nombre: 'Contextualización', descripcion: 'Conocimientos necesarios.' },
    { nombre: 'Apropiación del conocimiento', descripcion: 'Práctica y construcción.' },
    { nombre: 'Transferencia del conocimiento', descripcion: 'Aplicación al proyecto.' },
  ],
  accionesAuditoria: {
    crear: { label: 'Creó una guía', color: '#39a900' },
    editar: { label: 'Editó una guía', color: '#00a3af' },
    aprobar: { label: 'Aprobó una guía', color: '#00a3af' },
    devolver: { label: 'Devolvió una guía', color: '#ff9d2e' },
    publicar: { label: 'Publicó una guía', color: '#39a900' },
    inhabilitar: { label: 'Inhabilitó una guía', color: '#d9534f' },
    habilitar: { label: 'Habilitó una guía', color: '#39a900' },
    eliminar: { label: 'Eliminó una guía', color: '#d9534f' },
  },
  accionesSesion: {
    login: { label: 'Inició sesión', color: '#b0b8c4' },
    login_fallido: { label: 'Login fallido', color: '#d9534f' },
    logout: { label: 'Cerró sesión', color: '#b0b8c4' },
  },
  demo: {
    clave: 'sena2026',
    cuentas: [
      { usuario: 'superadmin', rol: 'superadmin' },
      { usuario: 'coordinador', rol: 'coordinador' },
      { usuario: 'cmendoza', rol: 'instructor' },
    ],
  },
}

// Fila de la matriz de permisos por rol (idéntica a matrizPermisos del Go):
// la coordinación aprueba o rechaza y consulta la auditoría; publicar es del
// instructor; el superadmin inhabilita, elimina y también consulta.
const PERMISOS = {
  superadmin: { inhabilitar: true, eliminar: true, auditoria: true },
  coordinador: { aprobar: true, auditoria: true },
  instructor: { crear: true, editar: true, publicar: true },
}

const USUARIOS = {
  superadmin: { nombre: 'Superadministrador', rol: 'superadmin' },
  coordinador: { nombre: 'Coordinación Académica', rol: 'coordinador' },
  cmendoza: { nombre: 'Instructor Carlos Mendoza', rol: 'instructor' },
}

function pagina(over = {}) {
  return {
    id: 'pg-x',
    titulo: 'Fundamentos de Programación',
    descripcion: 'Una guía de ejemplo',
    programa: 'ADSO',
    autor: 'cmendoza',
    autorNombre: 'Instructor Carlos Mendoza',
    estado: 'borrador',
    etiquetas: [],
    momentos: [],
    comentario: '',
    inhabilitada: false,
    ...over,
  }
}

const PAGINAS_BASE = [
  pagina({ id: 'pg-1', estado: 'publicada' }),
  pagina({ id: 'pg-2', titulo: 'Didáctica por Momentos Pedagógicos', autor: 'arestrepo', autorNombre: 'Instructora Ana Restrepo', estado: 'publicada', inhabilitada: true }),
  pagina({ id: 'pg-3', titulo: 'Redes y Conectividad', autor: 'jpalacios', autorNombre: 'Instructor Jorge Palacios', estado: 'revision' }),
]

function generarPaginas(n) {
  const estados = ['publicada', 'revision', 'borrador']
  return Array.from({ length: n }, (_, i) =>
    pagina({ id: `pg-x${i}`, titulo: `Guía de prueba ${i + 1}`, estado: estados[i % 3] }),
  )
}

// Registros de auditoría en orden cronológico (el más reciente, al final).
const REGISTROS_BASE = [
  { fecha: '2026-11-27T09:00:00Z', usuario: 'cmendoza', accion: 'crear', detalle: 'Fundamentos de Programación' },
  { fecha: '2026-11-27T09:05:00Z', usuario: 'coordinador', accion: 'aprobar', detalle: 'Fundamentos de Programación' },
  { fecha: '2026-11-27T09:10:00Z', usuario: 'cmendoza', accion: 'publicar', detalle: 'Fundamentos de Programación' },
  { fecha: '2026-11-27T09:15:00Z', usuario: 'coordinador', accion: 'login', detalle: '' },
  { fecha: '2026-11-27T09:20:00Z', usuario: 'jpalacios', accion: 'login_fallido', detalle: '' },
]

function generarRegistros(n) {
  return Array.from({ length: n }, (_, i) => ({
    fecha: `2026-11-27T09:${String(i).padStart(2, '0')}:00Z`,
    usuario: i % 2 ? 'coordinador' : 'cmendoza',
    accion: 'editar',
    detalle: `Guía de prueba ${i + 1}`,
  }))
}

function montarBackend({ paginas = PAGINAS_BASE, auditoria = REGISTROS_BASE, claveFallida = false } = {}) {
  const estado = {
    paginas: paginas.map((p) => ({ ...p, etiquetas: [...p.etiquetas], momentos: [...p.momentos] })),
    auditoria: auditoria.map((r) => ({ ...r })),
    siguienteId: 100,
  }
  const sesiones = new Map() // token -> usuario
  const resp = (status, body) => ({ ok: status < 400, status, json: () => Promise.resolve(body) })

  const fetchMock = vi.fn(async (ruta, opciones = {}) => {
    const url = new URL(ruta, 'http://localhost')
    const path = url.pathname
    const metodo = opciones.method ?? 'GET'

    if (path === '/api/login') {
      const { usuario, clave } = JSON.parse(opciones.body)
      const u = USUARIOS[usuario]
      if (!u || claveFallida || clave !== 'sena2026') {
        return resp(401, { error: 'usuario o contraseña incorrectos' })
      }
      const token = `tok-${usuario}`
      sesiones.set(token, usuario)
      return resp(200, { token, usuario, nombre: u.nombre, rol: u.rol, permisos: PERMISOS[u.rol] })
    }

    if (path === '/api/config') return resp(200, CONFIG)
    if (path === '/api/temas') {
      return resp(200, { programas: ['ADSO'], temas: { ADSO: ['Fundamentos de Programación', 'Programación Orientada a Objetos'] } })
    }

    // Endpoints autenticados a partir de aquí.
    const token = String(opciones.headers?.Authorization ?? '').replace('Bearer ', '')
    const usuarioActual = sesiones.get(token)

    if (path === '/api/me') {
      if (!usuarioActual) return resp(401, { error: 'sesión expirada, inicia sesión de nuevo' })
      const u = USUARIOS[usuarioActual]
      return resp(200, { usuario: usuarioActual, nombre: u.nombre, rol: u.rol, permisos: PERMISOS[u.rol] })
    }
    if (path === '/api/logout') return resp(204, null)

    if (path === '/api/stats') {
      const porEstado = {}
      for (const p of estado.paginas) porEstado[p.estado] = (porEstado[p.estado] ?? 0) + 1
      return resp(200, { total: estado.paginas.length, porEstado })
    }

    if (path === '/api/paginas' && metodo === 'GET') {
      const q = (url.searchParams.get('q') ?? '').toLowerCase()
      const filtroEstado = url.searchParams.get('estado') ?? ''
      const filtradas = estado.paginas.filter((p) => {
        if (filtroEstado && p.estado !== filtroEstado) return false
        if (q && !`${p.titulo} ${p.descripcion} ${(p.etiquetas ?? []).join(' ')}`.toLowerCase().includes(q)) return false
        return true
      })
      const total = filtradas.length
      let page = Number(url.searchParams.get('page') ?? 1)
      let limit = Number(url.searchParams.get('limit') ?? 12)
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

    if (!usuarioActual) return resp(401, { error: 'debes iniciar sesión' })
    const u = { ...USUARIOS[usuarioActual], permisos: PERMISOS[USUARIOS[usuarioActual].rol] }

    // Registro de auditoría: exige el permiso, oculta los eventos de sesión
    // para quien no sea superadmin (misma regla que el servidor Go), respeta
    // los filtros de usuario/acción y pagina desde el final (más recientes
    // primero).
    if (path === '/api/auditoria') {
      if (!u.permisos.auditoria) {
        return resp(403, { error: 'solo la coordinación académica o el superadministrador pueden consultar la auditoría' })
      }
      const eventosSesion = ['login', 'login_fallido', 'logout']
      const visibles = usuarioActual === 'superadmin'
        ? estado.auditoria
        : estado.auditoria.filter((r) => !eventosSesion.includes(r.accion))
      const usuarioFiltro = (url.searchParams.get('usuario') ?? '').toLowerCase()
      const accionFiltro = url.searchParams.get('accion') ?? ''
      const filtrados = visibles.filter((r) => {
        if (usuarioFiltro && r.usuario.toLowerCase() !== usuarioFiltro) return false
        if (accionFiltro && r.accion !== accionFiltro) return false
        return true
      })
      const total = filtrados.length
      let page = Number(url.searchParams.get('page') ?? 1)
      let limit = Number(url.searchParams.get('limit') ?? 50)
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

    if (path === '/api/paginas' && metodo === 'POST') {
      if (!u.permisos.crear) return resp(403, { error: 'solo los instructores pueden crear guías' })
      const datos = JSON.parse(opciones.body)
      const creada = pagina({ ...datos, id: `pg-${estado.siguienteId++}` })
      estado.paginas.unshift(creada)
      return resp(201, creada)
    }

    const match = path.match(/^\/api\/paginas\/([^/]+)(\/inhabilitar|\/aprobar|\/devolver|\/publicar)?$/)
    if (match) {
      const [, id, accion] = match
      const p = estado.paginas.find((x) => x.id === id)
      if (!p) return resp(404, { error: 'página no encontrada' })

      if (accion === '/inhabilitar') {
        if (!u.permisos.inhabilitar) return resp(403, { error: 'solo el superadministrador puede inhabilitar o habilitar guías' })
        p.inhabilitada = JSON.parse(opciones.body).inhabilitada
        return resp(200, p)
      }
      if (accion === '/aprobar') {
        if (!u.permisos.aprobar) return resp(403, { error: 'solo la coordinación académica puede aprobar o rechazar guías' })
        if (p.estado !== 'revision') return resp(403, { error: 'solo se pueden aprobar guías enviadas a revisión' })
        p.estado = 'aprobada'
        p.comentario = ''
        return resp(200, p)
      }
      if (accion === '/devolver') {
        if (!u.permisos.aprobar) return resp(403, { error: 'solo la coordinación académica puede aprobar o rechazar guías' })
        const comentario = JSON.parse(opciones.body).comentario
        if (!comentario?.trim()) return resp(400, { error: 'el comentario de rechazo es obligatorio' })
        if (p.estado === 'borrador') return resp(403, { error: 'la guía ya está en borrador con el instructor' })
        p.estado = 'borrador'
        p.comentario = comentario.trim()
        return resp(200, p)
      }
      if (accion === '/publicar') {
        if (!u.permisos.publicar) return resp(403, { error: 'solo el instructor responsable puede publicar su guía' })
        if (p.autor !== usuarioActual) return resp(403, { error: 'solo puedes publicar tus propias guías' })
        if (p.estado !== 'aprobada') return resp(403, { error: 'solo se pueden publicar guías aprobadas por la coordinación' })
        p.estado = 'publicada'
        p.comentario = ''
        return resp(200, p)
      }
      if (metodo === 'PUT') {
        if (!u.permisos.editar) return resp(403, { error: 'solo los instructores pueden editar sus propias guías' })
        Object.assign(p, JSON.parse(opciones.body))
        return resp(200, p)
      }
      if (metodo === 'DELETE') {
        if (!u.permisos.eliminar) return resp(403, { error: 'solo el superadministrador puede eliminar guías' })
        estado.paginas = estado.paginas.filter((x) => x.id !== id)
        return resp(204, null)
      }
    }

    return resp(404, { error: 'ruta desconocida' })
  })

  return { fetchMock, estado, sesiones }
}

function renderApp(opciones = {}) {
  const backend = montarBackend(opciones)
  vi.stubGlobal('fetch', backend.fetchMock)
  return { backend, ...render(<App />) }
}

// Siembra la sesión en localStorage (como la deja el login real) y registra
// el token en el backend fake ANTES de renderizar: el efecto que valida la
// sesión con /api/me corre durante el render, así que el token ya debe ser
// válido cuando la app arranca.
function renderConSesion(usuario, opciones = {}) {
  const u = USUARIOS[usuario]
  const backend = montarBackend(opciones)
  const token = `tok-${usuario}`
  backend.sesiones.set(token, usuario)
  localStorage.setItem(
    'sesion',
    JSON.stringify({ token, usuario, nombre: u.nombre, rol: u.rol, permisos: PERMISOS[u.rol] }),
  )
  vi.stubGlobal('fetch', backend.fetchMock)
  return { backend, ...render(<App />) }
}

function ultimaConsultaLista(backend) {
  const llamadas = backend.fetchMock.mock.calls.filter(
    ([ruta, op]) => ruta?.startsWith('/api/paginas') && (op?.method ?? 'GET') === 'GET',
  )
  return new URL(llamadas.at(-1)[0], 'http://localhost')
}

function ultimaConsultaAuditoria(backend) {
  const llamadas = backend.fetchMock.mock.calls.filter(([ruta]) => ruta?.startsWith('/api/auditoria'))
  return new URL(llamadas.at(-1)[0], 'http://localhost')
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('Login', () => {
  it('muestra las cuentas de demostración con la clave compartida', async () => {
    renderApp()
    expect(await screen.findByText('cmendoza')).toBeInTheDocument()
    expect(screen.getByText('sena2026')).toBeInTheDocument()
    expect(screen.getByText(/Coordinación Académica/)).toBeInTheDocument()
  })

  it('muestra un error con credenciales incorrectas', async () => {
    renderApp()
    const usuario = await screen.findByLabelText('Usuario')
    const clave = screen.getByLabelText('Contraseña')
    await userEvent.type(usuario, 'coordinador')
    await userEvent.type(clave, 'clave-mala')
    await userEvent.click(screen.getByRole('button', { name: 'Ingresar' }))
    expect(await screen.findByText(/usuario o contraseña incorrectos/)).toBeInTheDocument()
  })

  it('alterna la visibilidad de la contraseña con el botón del ojo', async () => {
    renderApp()
    const clave = await screen.findByLabelText('Contraseña')
    expect(clave).toHaveAttribute('type', 'password')

    await userEvent.type(clave, 'sena2026')
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar contraseña' }))
    expect(clave).toHaveAttribute('type', 'text')
    expect(clave).toHaveValue('sena2026')

    await userEvent.click(screen.getByRole('button', { name: 'Ocultar contraseña' }))
    expect(clave).toHaveAttribute('type', 'password')
  })

  it('pide confirmación en un diálogo SENA antes de cerrar la sesión', async () => {
    const { backend } = renderConSesion('coordinador')
    expect(await screen.findByText('Total de guías')).toBeInTheDocument()

    // El botón abre el diálogo estilizado (no el confirm() nativo del navegador).
    await userEvent.click(screen.getByRole('button', { name: /Cerrar sesión/ }))
    const dialogo = screen.getByRole('dialog')
    expect(dialogo).toHaveTextContent('Cerrar sesión')

    // Cancelar: la sesión sigue activa y no se llama al logout del servidor.
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }))
    expect(screen.getByText('Total de guías')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    // Aceptar: vuelve al login y el backend recibió POST /api/logout.
    await userEvent.click(screen.getByRole('button', { name: /Cerrar sesión/ }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cerrar sesión' }))
    expect(await screen.findByLabelText('Usuario')).toBeInTheDocument()
    const llamadasLogout = backend.fetchMock.mock.calls.filter(([ruta]) => ruta === '/api/logout')
    expect(llamadasLogout).toHaveLength(1)
  })

  it('al ingresar muestra el panel con la sesión y el botón de crear', async () => {
    renderApp()
    await userEvent.type(await screen.findByLabelText('Usuario'), 'cmendoza')
    await userEvent.type(screen.getByLabelText('Contraseña'), 'sena2026')
    await userEvent.click(screen.getByRole('button', { name: 'Ingresar' }))

    expect(await screen.findByRole('button', { name: /Nueva guía/ })).toBeInTheDocument()
    expect(screen.getByText('Total de guías')).toBeInTheDocument()
    // La pantalla de login (con sus cuentas demo) ya no está; el header muestra
    // el nombre y la insignia del rol.
    expect(screen.queryByText('Cuentas de demostración')).not.toBeInTheDocument()
    expect(screen.getAllByText('Instructor').length).toBeGreaterThanOrEqual(1)
  })
})

describe('Botones según la matriz de permisos', () => {
  it('el instructor edita solo sus borradores, nunca elimina', async () => {
    const paginas = [
      pagina({ id: 'pg-1', estado: 'publicada' }),
      pagina({ id: 'pg-9', titulo: 'Borrador propio', estado: 'borrador' }),
      pagina({ id: 'pg-3', titulo: 'Redes y Conectividad', autor: 'jpalacios', autorNombre: 'Instructor Jorge Palacios', estado: 'revision' }),
    ]
    renderConSesion('cmendoza', { paginas })

    expect(await screen.findByText('Borrador propio')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Editar' })).toHaveLength(1) // solo el borrador propio
    expect(screen.queryByRole('button', { name: 'Eliminar' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Nueva guía/ })).toBeInTheDocument()
  })

  it('el instructor ve Publicar en su guía aprobada por la coordinación', async () => {
    renderConSesion('cmendoza', {
      paginas: [
        pagina({ id: 'pg-9', titulo: 'Guía aprobada', estado: 'aprobada' }),
        pagina({ id: 'pg-3', titulo: 'Redes y Conectividad', autor: 'jpalacios', autorNombre: 'Instructor Jorge Palacios', estado: 'aprobada' }),
      ],
    })

    expect(await screen.findByText('Guía aprobada')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Publicar' })).toHaveLength(1) // solo la propia
  })

  it('el coordinador no crea ni edita: aprueba y rechaza las guías en revisión', async () => {
    renderConSesion('coordinador')

    expect(await screen.findByText('Redes y Conectividad')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Aprobar' })).toHaveLength(1) // pg-3 está en revisión
    expect(screen.getAllByRole('button', { name: 'Rechazar' })).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: 'Devolver' })).toHaveLength(1) // pg-1 publicada (pg-2 inhabilitada)
    expect(screen.queryByRole('button', { name: /Nueva guía/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Eliminar' })).not.toBeInTheDocument()
  })

  it('el superadmin inhabilita y elimina, y no ve el botón de crear', async () => {
    renderConSesion('superadmin')

    expect(await screen.findByText('Fundamentos de Programación')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Inhabilitar' })).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Habilitar' })).toBeInTheDocument() // pg-2 está inhabilitada
    expect(screen.getAllByRole('button', { name: 'Eliminar' })).toHaveLength(3)
    expect(screen.queryByRole('button', { name: /Nueva guía/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument()
  })
})

describe('Asistente por momentos', () => {
  it('arma la guía por secciones: identificación, momentos y vista previa', async () => {
    const { backend } = renderConSesion('cmendoza')

    await userEvent.click(await screen.findByRole('button', { name: /Nueva guía/ }))

    // Paso 1: identificación. El instructor responsable es solo su nombre.
    await userEvent.selectOptions(screen.getByLabelText('Programa de formación *'), 'ADSO')
    await userEvent.selectOptions(screen.getByLabelText('Tema *'), 'Fundamentos de Programación')
    expect(screen.getByLabelText('Instructor responsable')).toHaveValue('Instructor Carlos Mendoza')
    await userEvent.type(screen.getByLabelText(/Etiquetas/), 'prueba, calidad')
    await userEvent.click(screen.getByRole('button', { name: /Continuar/ }))

    // Un paso por momento pedagógico (los 4 base de /api/config).
    for (const texto of [
      'Actividades de reflexión inicial del tema.',
      'Actividades de contextualización del tema.',
      'Actividades de apropiación del tema.',
      'Actividades de transferencia al proyecto.',
    ]) {
      expect(screen.getByText(/Momento \d de 4/)).toBeInTheDocument()
      await userEvent.type(screen.getByLabelText(/Contenido del momento/), texto)
      await userEvent.click(screen.getByRole('button', { name: /Continuar/ }))
    }

    // Vista previa con la guía armada y la decisión final.
    expect(screen.getByText(/Guía de Aprendizaje/i)).toBeInTheDocument()
    expect(screen.getByText('3.1 Reflexión inicial')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Guardar como borrador' }))

    expect(await screen.findByText('Guía creada ✓')).toBeInTheDocument()
    const llamada = backend.fetchMock.mock.calls.find(
      ([ruta, op]) => ruta === '/api/paginas' && op?.method === 'POST',
    )
    expect(llamada).toBeTruthy()
    const cuerpo = JSON.parse(llamada[1].body)
    expect(cuerpo.titulo).toBe('Fundamentos de Programación')
    expect(cuerpo.autor).toBe('cmendoza') // el autor viaja como usuario, no como nombre
    expect(cuerpo.estado).toBe('borrador')
    expect(cuerpo.etiquetas).toEqual(['prueba', 'calidad'])
    expect(cuerpo.momentos).toHaveLength(4)
    expect(cuerpo.momentos[0]).toEqual({ nombre: 'Reflexión inicial', contenido: 'Actividades de reflexión inicial del tema.' })
  })

  it('permite agregar momentos adicionales a los 4 base', async () => {
    renderConSesion('cmendoza')

    await userEvent.click(await screen.findByRole('button', { name: /Nueva guía/ }))
    await userEvent.selectOptions(screen.getByLabelText('Programa de formación *'), 'ADSO')
    await userEvent.selectOptions(screen.getByLabelText('Tema *'), 'Fundamentos de Programación')
    await userEvent.click(screen.getByRole('button', { name: /Continuar/ }))

    // Rellena los 4 base y agrega un quinto momento con nombre propio.
    for (let i = 0; i < 4; i++) {
      await userEvent.type(screen.getByLabelText(/Contenido del momento/), `contenido ${i + 1}`)
      await userEvent.click(screen.getByRole('button', { name: /Continuar/ }))
    }
    await userEvent.click(screen.getByRole('button', { name: /Agregar momento/ }))
    await userEvent.type(screen.getByLabelText('Nombre del momento *'), 'Evaluación y cierre')
    await userEvent.type(screen.getByLabelText(/Contenido del momento/), 'cierre de la guía')
    await userEvent.click(screen.getByRole('button', { name: /Continuar/ }))

    expect(screen.getByText('3.5 Evaluación y cierre')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Guardar como borrador' }))
    expect(await screen.findByText('Guía creada ✓')).toBeInTheDocument()
  })

  it('exige el contenido de cada momento antes de continuar', async () => {
    renderConSesion('cmendoza')

    await userEvent.click(await screen.findByRole('button', { name: /Nueva guía/ }))
    await userEvent.selectOptions(screen.getByLabelText('Programa de formación *'), 'ADSO')
    await userEvent.selectOptions(screen.getByLabelText('Tema *'), 'Fundamentos de Programación')
    await userEvent.click(screen.getByRole('button', { name: /Continuar/ }))

    await userEvent.click(screen.getByRole('button', { name: /Continuar/ }))
    expect(await screen.findByText(/escribe el contenido de este momento/)).toBeInTheDocument()
    expect(screen.getByText(/Momento 1 de 4/)).toBeInTheDocument() // no avanzó
  })
})

describe('Revisión de la coordinación', () => {
  it('rechaza una guía en revisión con comentario obligatorio y el instructor lo ve', async () => {
    const { backend } = renderConSesion('coordinador')

    await screen.findByText('Redes y Conectividad')
    await userEvent.click(screen.getByRole('button', { name: 'Rechazar' }))

    const dialogo = screen.getByRole('dialog')
    expect(dialogo).toHaveTextContent('volverá a Borrador')
    // Sin comentario no se puede rechazar.
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Rechazar' }))
    expect(within(dialogo).getByText(/comentario de rechazo es obligatorio/)).toBeInTheDocument()

    await userEvent.type(within(dialogo).getByLabelText(/Comentario para el instructor/), 'Falta la rúbrica de evaluación')
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Rechazar' }))

    expect(await screen.findByText('Guía devuelta al borrador con tu comentario')).toBeInTheDocument()
    const llamada = backend.fetchMock.mock.calls.find(
      ([ruta, op]) => ruta === '/api/paginas/pg-3/devolver' && op?.method === 'POST',
    )
    expect(JSON.parse(llamada[1].body)).toEqual({ comentario: 'Falta la rúbrica de evaluación' })
    // La tarjeta vuelve como borrador y muestra el comentario de la coordinación.
    expect(await screen.findByText(/Devuelta por la coordinación/)).toBeInTheDocument()
    expect(screen.getByText(/Falta la rúbrica de evaluación/)).toBeInTheDocument()
  })

  it('aprueba una guía en revisión y publica una aprobada propia', async () => {
    const { backend } = renderConSesion('coordinador')

    await screen.findByText('Redes y Conectividad')
    await userEvent.click(screen.getByRole('button', { name: 'Aprobar' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Aprobar' }))

    expect(await screen.findByText(/Guía aprobada ✓/)).toBeInTheDocument()
    const llamada = backend.fetchMock.mock.calls.find(
      ([ruta, op]) => ruta === '/api/paginas/pg-3/aprobar' && op?.method === 'POST',
    )
    expect(llamada).toBeTruthy()
  })
})

describe('Visor de guía', () => {
  const conMomentos = pagina({
    id: 'pg-3',
    titulo: 'Redes y Conectividad',
    estado: 'revision',
    autor: 'jpalacios',
    autorNombre: 'Instructor Jorge Palacios',
    momentos: [
      { nombre: 'Reflexión inicial', contenido: 'Actividades de saberes previos.' },
      { nombre: 'Contextualización', contenido: 'Actividades de conocimiento necesario.' },
    ],
  })

  it('muestra el documento GFPI-F-135 desde la tarjeta para cualquier rol', async () => {
    renderConSesion('coordinador', { paginas: [conMomentos] })

    expect(await screen.findByText('Redes y Conectividad')).toBeInTheDocument()
    // El botón Ver está en todas las tarjetas, sin importar la matriz de permisos.
    await userEvent.click(screen.getByRole('button', { name: 'Ver' }))

    const visor = screen.getByRole('dialog')
    expect(within(visor).getByText('3.1 Reflexión inicial')).toBeInTheDocument()
    expect(within(visor).getByText('3.2 Contextualización')).toBeInTheDocument()
    // El instructor responsable es el autor de la guía, no quien la consulta.
    expect(within(visor).getByText('Instructor Jorge Palacios')).toBeInTheDocument()
    expect(within(visor).getByRole('button', { name: 'Descargar PDF' })).toBeInTheDocument()
  })

  it('Descargar PDF invoca la impresión del navegador una sola vez', async () => {
    const imprimir = vi.fn()
    vi.stubGlobal('print', imprimir)
    renderConSesion('coordinador', { paginas: [conMomentos] })

    await screen.findByText('Redes y Conectividad')
    await userEvent.click(screen.getByRole('button', { name: 'Ver' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Descargar PDF' }))

    expect(imprimir).toHaveBeenCalledTimes(1)
  })

  it('muestra el comentario de la coordinación en las guías devueltas', async () => {
    renderConSesion('cmendoza', {
      paginas: [
        pagina({
          id: 'pg-7',
          estado: 'borrador',
          comentario: 'Falta la rúbrica de evaluación',
          momentos: [{ nombre: 'Reflexión inicial', contenido: 'Actividades iniciales.' }],
        }),
      ],
    })

    expect(await screen.findByText('Fundamentos de Programación')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Ver' }))

    const visor = screen.getByRole('dialog')
    expect(within(visor).getByText(/Devuelta por la coordinación/)).toBeInTheDocument()
    expect(within(visor).getByText('Falta la rúbrica de evaluación')).toBeInTheDocument()
    expect(within(visor).getByText('3.1 Reflexión inicial')).toBeInTheDocument()
  })

  it('se cierra sin dejar el diálogo abierto', async () => {
    renderConSesion('coordinador')

    expect(await screen.findByText('Redes y Conectividad')).toBeInTheDocument()
    // Tres tarjetas, tres botones Ver (uno por guía): se abre el de la primera.
    await userEvent.click(screen.getAllByRole('button', { name: 'Ver' })[0])
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cerrar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('Panel de auditoría', () => {
  it('el instructor no ve el botón del registro de auditoría', async () => {
    renderConSesion('cmendoza')

    expect(await screen.findByText('Total de guías')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Auditoría/ })).not.toBeInTheDocument()
  })

  it('el coordinador abre el registro, ve el flujo de guías sin eventos de sesión y lo cierra', async () => {
    renderConSesion('coordinador')

    await userEvent.click(await screen.findByRole('button', { name: /Auditoría/ }))
    const panel = screen.getByRole('dialog', { name: 'Registro de auditoría' })
    // La primera carga llega tras el debounce; el registro más reciente va
    // primero y cada acción usa la etiqueta del catálogo de /api/config
    // (las aserciones van contra las filas del listado, no contra las
    // opciones del selector que llevan el mismo texto).
    const filas = await within(panel).findAllByRole('listitem')
    expect(filas[0]).toHaveTextContent('Publicó una guía')
    expect(filas[0]).toHaveTextContent('cmendoza')
    const textos = filas.map((f) => f.textContent)
    expect(textos.some((t) => t.includes('Creó una guía'))).toBe(true)
    expect(textos.some((t) => t.includes('Fundamentos de Programación'))).toBe(true)
    // El servidor no envía eventos de sesión a la coordinación y el filtro
    // tampoco los ofrece.
    expect(within(panel).queryByRole('option', { name: 'Inició sesión' })).not.toBeInTheDocument()
    expect(within(panel).queryByRole('option', { name: 'Login fallido' })).not.toBeInTheDocument()

    await userEvent.click(within(panel).getByRole('button', { name: 'Cerrar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('el superadmin ve además los eventos de sesión del registro', async () => {
    renderConSesion('superadmin')

    await userEvent.click(await screen.findByRole('button', { name: /Auditoría/ }))
    const panel = screen.getByRole('dialog', { name: 'Registro de auditoría' })
    // El más reciente de los registros es un intento de sesión fallido.
    const filas = await within(panel).findAllByRole('listitem')
    expect(filas[0]).toHaveTextContent('Login fallido')
    expect(filas[0]).toHaveTextContent('jpalacios')
    // Y el filtro incluye las acciones de sesión.
    expect(within(panel).getByRole('option', { name: 'Inició sesión' })).toBeInTheDocument()
  })

  it('filtra por acción y vuelve a la primera página', async () => {
    const { backend } = renderConSesion('coordinador')

    await userEvent.click(await screen.findByRole('button', { name: /Auditoría/ }))
    await userEvent.selectOptions(screen.getByLabelText('Filtrar por acción'), 'crear')

    // La petición sale tras el debounce con el filtro y la página reiniciada;
    // el listado queda solo con los registros de crear.
    await waitFor(() => {
      const url = ultimaConsultaAuditoria(backend)
      expect(url.searchParams.get('accion')).toBe('crear')
      expect(url.searchParams.get('page')).toBe('1')
    })
    const panel = screen.getByRole('dialog', { name: 'Registro de auditoría' })
    const filas = await waitFor(() => {
      const lista = within(panel).getAllByRole('listitem')
      expect(lista).toHaveLength(1)
      return lista
    })
    expect(filas[0]).toHaveTextContent('Creó una guía')
    expect(filas[0]).toHaveTextContent('cmendoza')
  })

  it('pagina el registro con Anterior/Siguiente', async () => {
    const { backend } = renderConSesion('coordinador', { auditoria: generarRegistros(15) })

    await userEvent.click(await screen.findByRole('button', { name: /Auditoría/ }))
    const panel = screen.getByRole('dialog', { name: 'Registro de auditoría' })
    expect(await within(panel).findByText(/Página 1 de 2 · 15 registros/)).toBeInTheDocument()

    await userEvent.click(within(panel).getByRole('button', { name: /Siguiente/ }))
    await waitFor(() => expect(ultimaConsultaAuditoria(backend).searchParams.get('page')).toBe('2'))
    expect(within(panel).getByText(/Página 2 de 2/)).toBeInTheDocument()
    expect(within(panel).getByRole('button', { name: /Siguiente/ })).toBeDisabled()
  })
})

describe('Paginación', () => {
  it('navega entre páginas y el filtro vuelve a la primera', async () => {
    const { backend } = renderConSesion('coordinador', { paginas: generarPaginas(15) })

    expect(await screen.findByText(/Página 1 de 2 · 15 guías/)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /Siguiente/ }))
    // El contador de página se actualiza al instante por estado; la petición
    // con page=2 sale tras el debounce de 300 ms, por eso se espera la URL.
    await waitFor(() => expect(ultimaConsultaLista(backend).searchParams.get('page')).toBe('2'))
    expect(ultimaConsultaLista(backend).searchParams.get('limit')).toBe('12')
    expect(screen.getByText(/Página 2 de 2/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Siguiente/ })).toBeDisabled()

    await userEvent.click(screen.getByRole('button', { name: 'Publicada' }))
    await waitFor(() => {
      const url = ultimaConsultaLista(backend)
      expect(url.searchParams.get('estado')).toBe('publicada')
      expect(url.searchParams.get('page')).toBe('1')
    })
    // Con una sola página solo se muestra el conteo, sin controles.
    expect(await screen.findByText('5 guías')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Siguiente/ })).not.toBeInTheDocument()
  })
})

describe('Toast', () => {
  it('se muestra al eliminar (con diálogo de confirmación) y desaparece solo a los 3 segundos', async () => {
    renderConSesion('superadmin')

    await screen.findByText('Fundamentos de Programación')
    await userEvent.click(screen.getAllByRole('button', { name: 'Eliminar' })[0])

    // El diálogo estilizado muestra la advertencia antes de eliminar.
    const dialogo = screen.getByRole('dialog')
    expect(dialogo).toHaveTextContent('Esta acción no se puede deshacer')
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Eliminar' }))

    expect(await screen.findByText('Guía eliminada')).toBeInTheDocument()
    await waitFor(
      () => expect(screen.queryByText('Guía eliminada')).not.toBeInTheDocument(),
      { timeout: 4500 },
    )
  })
})

describe('Componentes', () => {
  it('Badge usa la etiqueta y color de la configuración, con fallback para estados desconocidos', () => {
    const { rerender } = render(<Badge estado="aprobada" estados={CONFIG.estados} />)
    expect(screen.getByText('Aprobada')).toBeInTheDocument()
    expect(screen.getByText('Aprobada')).toHaveStyle({ color: '#00a3af' })

    rerender(<Badge estado="desconocido" estados={CONFIG.estados} />)
    expect(screen.getByText('desconocido')).toBeInTheDocument()
  })
})
