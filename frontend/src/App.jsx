import { useCallback, useEffect, useRef, useState } from 'react'

const API = '/api/paginas'

// Límite de guías por solicitud (paginación del backend).
const LIMITE_PAGINA = 12

// Configuración de respaldo mientras llega GET /api/config: modo degradado
// con etiquetas crudas y colores neutros. El backend es la única fuente de
// verdad de estados, roles, momentos, acciones de auditoría y cuentas demo.
const CONFIG_VACIA = {
  estados: {},
  roles: {},
  momentos: [],
  accionesAuditoria: {},
  accionesSesion: {},
  demo: { clave: '', cuentas: [] },
}

async function api(path, options = {}, token = null) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) }
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(path, { ...options, headers })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    const err = new Error(body.error || `Error ${res.status}`)
    err.status = res.status
    throw err
  }
  if (res.status === 204) return null
  return res.json()
}

// Formato legible para las fechas RFC3339 del registro de auditoría
// (es-CO, con hora). Si la fecha no se puede parsear, se muestra tal cual.
function formatoFecha(rfc3339) {
  const fecha = new Date(rfc3339)
  return Number.isNaN(fecha.getTime())
    ? rfc3339
    : fecha.toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })
}

export function Badge({ estado, estados = {} }) {
  const e = estados[estado]
  const color = e?.color ?? '#7c8896'
  return (
    <span className="badge" style={{ background: `${color}1a`, color, borderColor: color }}>
      {e?.label ?? estado}
    </span>
  )
}

export function BadgeRol({ rol, roles = {} }) {
  const clases = {
    superadmin: 'badge-rol-super',
    coordinador: 'badge-rol-coord',
    instructor: 'badge-rol-inst',
  }
  return (
    <span className={`badge-rol ${clases[rol] || 'badge-rol-inst'}`}>
      {roles[rol] || rol}
    </span>
  )
}

export function Dashboard({ stats, estados = {} }) {
  const items = [
    { label: 'Total de guías', value: stats?.total ?? 0, color: '#00a3af' },
    {
      label: `${estados.publicada?.label ?? 'Publicada'}s`,
      value: stats?.porEstado?.publicada ?? 0,
      color: estados.publicada?.color ?? '#39a900',
    },
    {
      label: estados.aprobada?.label ?? 'Aprobada',
      value: stats?.porEstado?.aprobada ?? 0,
      color: estados.aprobada?.color ?? '#00a3af',
    },
    {
      label: estados.revision?.label ?? 'En revisión',
      value: stats?.porEstado?.revision ?? 0,
      color: estados.revision?.color ?? '#ff9d2e',
    },
    {
      label: `${estados.borrador?.label ?? 'Borrador'}es`,
      value: stats?.porEstado?.borrador ?? 0,
      color: estados.borrador?.color ?? '#7c8896',
    },
  ]
  return (
    <section className="dashboard">
      {items.map((it) => (
        <div key={it.label} className="stat-card" style={{ borderTopColor: it.color }}>
          <span className="stat-value">{it.value}</span>
          <span className="stat-label">{it.label}</span>
        </div>
      ))}
    </section>
  )
}

export function LoginScreen({ onLogin, config = CONFIG_VACIA }) {
  const [usuario, setUsuario] = useState('')
  const [clave, setClave] = useState('')
  const [mostrarClave, setMostrarClave] = useState(false)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  const enviar = async (e) => {
    e.preventDefault()
    setError('')
    setEnviando(true)
    try {
      const data = await api('/api/login', {
        method: 'POST',
        body: JSON.stringify({ usuario, clave }),
      })
      onLogin(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="login-fondo">
      <form className="login" onSubmit={enviar}>
        <div className="login-logo">SE</div>
        <h1>Gestión de Páginas Pedagógicas</h1>
        <p className="login-sub">Servicio Nacional de Aprendizaje · SENA</p>
        <label>
          Usuario
          <input value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="username" required />
        </label>
        <label>
          Contraseña
          <div className="campo-clave">
            <input
              type={mostrarClave ? 'text' : 'password'}
              value={clave}
              onChange={(e) => setClave(e.target.value)}
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              className="btn-ver-clave"
              onClick={() => setMostrarClave(!mostrarClave)}
              aria-label={mostrarClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              title={mostrarClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {mostrarClave ? (
                  <>
                    <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                    <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                    <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                    <line x1="2" y1="2" x2="22" y2="22" />
                  </>
                ) : (
                  <>
                    <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                  </>
                )}
              </svg>
            </button>
          </div>
        </label>
        {error && <p className="form-error">⚠ {error}</p>}
        <button className="btn btn-primary" type="submit" disabled={enviando}>
          {enviando ? 'Ingresando…' : 'Ingresar'}
        </button>
        {config.demo.cuentas.length > 0 && (
          <div className="login-demo">
            <strong>Cuentas de demostración</strong>
            {config.demo.clave && (
              <>
                {' '} (contraseña: <code>{config.demo.clave}</code>)
              </>
            )}
            <ul>
              {config.demo.cuentas.map((c) => (
                <li key={c.usuario}>
                  <code>{c.usuario}</code> — {config.roles[c.rol] || c.rol}
                </li>
              ))}
            </ul>
          </div>
        )}
      </form>
    </div>
  )
}

// AsistenteGuia crea o edita una guía por secciones (formato GFPI-F-135):
// paso 1 identificación, un paso por momento pedagógico (los base vienen de
// /api/config y el instructor puede agregar más) y una vista previa con la
// guía armada, donde elige guardarla como borrador o enviarla a revisión.
export function AsistenteGuia({ inicial = null, catalogo, sesion, config = CONFIG_VACIA, onGuardar, onCerrar }) {
  const momentosBase = config.momentos?.length ? config.momentos : []
  const nombresBase = new Set(momentosBase.map((m) => m.nombre))
  const [paso, setPaso] = useState(0)
  const [error, setError] = useState('')
  const [datos, setDatos] = useState({
    titulo: inicial?.titulo || '',
    descripcion: inicial?.descripcion || '',
    programa: inicial?.programa || catalogo.programas[0] || '',
    etiquetas: Array.isArray(inicial?.etiquetas) ? inicial.etiquetas.join(', ') : inicial?.etiquetas || '',
    contenido: inicial?.contenido || '',
  })
  const [momentos, setMomentos] = useState(() => {
    if (inicial?.momentos?.length) {
      return inicial.momentos.map((m) => ({ nombre: m.nombre, contenido: m.contenido }))
    }
    return momentosBase.map((m) => ({ nombre: m.nombre, contenido: '' }))
  })

  const temasDisponibles = catalogo.temas?.[datos.programa] || []
  // El instructor siempre es el responsable de su guía (regla del servidor:
  // solo los instructores crean, a su propio nombre).
  const totalPasos = momentos.length + 2
  const esMomento = paso >= 1 && paso <= momentos.length
  const momentoActual = esMomento ? momentos[paso - 1] : null
  const enVistaPrevia = paso === totalPasos - 1

  const setDato = (campo) => (e) => setDatos({ ...datos, [campo]: e.target.value })
  const setMomento = (campo, i) => (e) =>
    setMomentos(momentos.map((m, j) => (j === i ? { ...m, [campo]: e.target.value } : m)))

  const agregarMomento = () => {
    setMomentos([...momentos, { nombre: '', contenido: '' }])
    setPaso(momentos.length + 1) // el paso del momento recién agregado
    setError('')
  }
  const quitarMomento = (i) => {
    setMomentos(momentos.filter((_, j) => j !== i))
    setPaso((p) => Math.min(p, momentos.length))
    setError('')
  }

  const continuar = () => {
    setError('')
    if (paso === 0) {
      if (!datos.programa || !datos.titulo) {
        setError('elige el programa de formación y el tema de la guía')
        return
      }
    }
    if (momentoActual) {
      if (!momentoActual.contenido.trim()) {
        setError('escribe el contenido de este momento antes de continuar')
        return
      }
      if (!nombresBase.has(momentoActual.nombre) && !momentoActual.nombre.trim()) {
        setError('dale un nombre al momento antes de continuar')
        return
      }
    }
    setPaso(paso + 1)
  }

  const guardar = async (estado) => {
    setError('')
    try {
      await onGuardar({
        titulo: datos.titulo,
        descripcion: datos.descripcion,
        programa: datos.programa,
        contenido: datos.contenido,
        autor: sesion.usuario,
        estado,
        etiquetas: datos.etiquetas
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        momentos: momentos.map((m) => ({ nombre: m.nombre, contenido: m.contenido })),
      })
    } catch (err) {
      setError(err.message)
    }
  }

  const tituloPaso = paso === 0
    ? 'Identificación de la guía'
    : enVistaPrevia
      ? 'Vista previa de la guía'
      : `Momento ${paso} de ${momentos.length}`
  const momentoBase = momentoActual ? momentosBase.find((m) => m.nombre === momentoActual.nombre) : null

  return (
    <div className="modal-overlay" onClick={onCerrar}>
      <div className="modal modal-asistente" onClick={(e) => e.stopPropagation()}>
        <h2>{inicial?.id ? 'Editar guía pedagógica' : 'Nueva guía pedagógica'}</h2>
        <div className="asistente-progreso" aria-label={`Paso ${paso + 1} de ${totalPasos}`}>
          {Array.from({ length: totalPasos }, (_, i) => (
            <span key={i} className={`paso-punto ${i <= paso ? 'lleno' : ''}`} aria-hidden="true" />
          ))}
          <span className="paso-titulo">{tituloPaso}</span>
        </div>

        {paso === 0 && (
          <>
            <div className="form-row">
              <label>
                Programa de formación *
                <select value={datos.programa} onChange={(e) => setDatos({ ...datos, programa: e.target.value, titulo: '' })}>
                  <option value="">Selecciona un programa…</option>
                  {(catalogo.programas || []).map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </label>
              <label>
                Tema *
                <select value={datos.titulo} onChange={setDato('titulo')} disabled={temasDisponibles.length === 0}>
                  <option value="">
                    {datos.programa ? 'Selecciona un tema…' : 'Primero elige el programa'}
                  </option>
                  {temasDisponibles.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Instructor responsable
              <input className="campo-lectura" value={sesion.nombre} readOnly disabled />
            </label>
            <label>
              Presentación
              <textarea rows={3} value={datos.descripcion} onChange={setDato('descripcion')} placeholder="Propósito y alcance de la guía (sección Presentación del formato GFPI-F-135)" />
            </label>
            <label>
              Etiquetas (separadas por coma)
              <input value={datos.etiquetas} onChange={setDato('etiquetas')} placeholder="bases de datos, sql, modelado" />
            </label>
          </>
        )}

        {momentoActual && (
          <>
            {nombresBase.has(momentoActual.nombre) ? (
              <div className="momento-encabezado">
                <strong>Momento {paso} · {momentoActual.nombre}</strong>
                {momentoBase?.descripcion && <p>{momentoBase.descripcion}</p>}
              </div>
            ) : (
              <label>
                Nombre del momento *
                <input
                  value={momentoActual.nombre}
                  onChange={setMomento('nombre', paso - 1)}
                  placeholder="Ej. Evaluación y cierre, Proyecto de aula…"
                />
              </label>
            )}
            <label>
              Contenido del momento *
              <textarea
                rows={8}
                value={momentoActual.contenido}
                onChange={setMomento('contenido', paso - 1)}
                placeholder="Describe las actividades, orientaciones, recursos y productos de este momento…"
              />
            </label>
            <div className="asistente-extras">
              <button type="button" className="btn btn-ghost" onClick={agregarMomento}>＋ Agregar momento</button>
              {!nombresBase.has(momentoActual.nombre) && (
                <button type="button" className="btn btn-ghost btn-danger-texto" onClick={() => quitarMomento(paso - 1)}>
                  ✕ Quitar este momento
                </button>
              )}
            </div>
          </>
        )}

        {enVistaPrevia && (
          <>
            <VistaPreviaGuia datos={datos} momentos={momentos} instructorNombre={sesion.nombre} />
            <div className="asistente-extras">
              <button type="button" className="btn btn-ghost" onClick={agregarMomento}>＋ Agregar momento</button>
            </div>
          </>
        )}

        {error && <p className="form-error">⚠ {error}</p>}
        <div className="modal-actions">
          {paso === 0 ? (
            <button type="button" className="btn btn-ghost" onClick={onCerrar}>Cancelar</button>
          ) : (
            <button type="button" className="btn btn-ghost" onClick={() => { setError(''); setPaso(paso - 1) }}>‹ Regresar</button>
          )}
          {!enVistaPrevia && (
            <button type="button" className="btn btn-primary" onClick={continuar}>Continuar ›</button>
          )}
          {enVistaPrevia && !inicial?.id && (
            <>
              <button type="button" className="btn btn-ghost" onClick={() => guardar('borrador')}>Guardar como borrador</button>
              <button type="button" className="btn btn-primary" onClick={() => guardar('revision')}>Enviar a revisión</button>
            </>
          )}
          {enVistaPrevia && inicial?.id && (
            <>
              <button type="button" className="btn btn-ghost" onClick={() => guardar(inicial.estado)}>Guardar cambios</button>
              {inicial.estado !== 'aprobada' && inicial.estado !== 'publicada' && (
                <button type="button" className="btn btn-primary" onClick={() => guardar('revision')}>Guardar y enviar a revisión</button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

// VistaPreviaGuia arma la guía completa (formato GFPI-F-135). La usa el
// asistente para que el instructor la revise antes de guardar o enviar a
// revisión, y el visor de la tarjeta (VisorGuia) para mostrar el documento
// ya guardado. El nombre del instructor llega como prop: en el asistente es
// la propia sesión y en el visor el autor de la guía.
export function VistaPreviaGuia({ datos, momentos, instructorNombre }) {
  const llenos = momentos.filter((m) => m.contenido.trim())
  return (
    <div className="guia-doc">
      <div className="guia-portada">
        <span className="guia-entidad">Proceso de Gestión de la Formación Profesional Integral</span>
        <strong className="guia-titulo">Guía de Aprendizaje</strong>
        <span className="guia-tema">{datos.titulo || '—'}</span>
        <span className="guia-programa">{datos.programa || '—'}</span>
      </div>
      <div className="guia-seccion">
        <h4>1. Identificación de la guía</h4>
        <div className="guia-dato"><span>Programa de formación</span>{datos.programa || '—'}</div>
        <div className="guia-dato"><span>Tema / competencia</span>{datos.titulo || '—'}</div>
        <div className="guia-dato"><span>Instructor responsable</span>{instructorNombre || '—'}</div>
        {datos.etiquetas.trim() && <div className="guia-dato"><span>Palabras clave</span>{datos.etiquetas}</div>}
      </div>
      {datos.descripcion.trim() && (
        <div className="guia-seccion">
          <h4>2. Presentación</h4>
          <p>{datos.descripcion}</p>
        </div>
      )}
      <div className="guia-seccion">
        <h4>3. Formulación de las actividades de aprendizaje</h4>
        {llenos.length === 0 && <p className="guia-vacio">Esta guía aún no tiene momentos escritos.</p>}
        {llenos.map((m, i) => (
          <div key={`${m.nombre}-${i}`} className="guia-momento">
            <h5>3.{i + 1} {m.nombre}</h5>
            <p>{m.contenido}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

// VisorGuia muestra la guía guardada en formato GFPI-F-135 desde la tarjeta,
// disponible para cualquier rol: la coordinación lee el contenido antes de
// aprobar o rechazar y el instructor revisa lo que envió. "Descargar PDF"
// abre el diálogo de impresión del navegador, que permite guardar el documento
// como PDF (el CSS @media print deja en la hoja solo el documento).
export function VisorGuia({ guia, onCerrar }) {
  const datos = {
    titulo: guia.titulo,
    programa: guia.programa,
    descripcion: guia.descripcion || '',
    etiquetas: (guia.etiquetas ?? []).join(', '),
  }
  return (
    <div className="modal-overlay visor-overlay" onClick={onCerrar}>
      <div
        className="modal visor-guia"
        role="dialog"
        aria-modal="true"
        aria-label={`Guía ${guia.titulo}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="visor-cabecera">
          <h2>{guia.titulo}</h2>
          <div className="visor-acciones">
            <button type="button" className="btn btn-primary" onClick={() => window.print()}>
              Descargar PDF
            </button>
            <button type="button" className="btn btn-ghost" onClick={onCerrar}>Cerrar</button>
          </div>
        </div>
        {guia.comentario && guia.estado === 'borrador' && (
          <div className="comentario-coordinacion">
            <strong>↩ Devuelta por la coordinación:</strong> {guia.comentario}
          </div>
        )}
        <VistaPreviaGuia
          datos={datos}
          momentos={guia.momentos ?? []}
          instructorNombre={guia.autorNombre || guia.autor}
        />
      </div>
    </div>
  )
}

// PanelAuditoria muestra el registro de acciones de la plataforma
// (GET /api/auditoria, permiso "auditoria": coordinación y superadmin) en un
// modal ancho: filtros por usuario y acción con debounce, fechas legibles y
// paginación. Las etiquetas y colores de cada acción vienen del catálogo de
// /api/config (accionesAuditoria y accionesSesion), igual que los estados de
// las guías. El servidor decide qué eventos ve cada rol: la coordinación
// sigue el flujo de las guías y solo el superadministrador recibe además los
// eventos de sesión (verSesiones), que entonces aparecen en el filtro.
export function PanelAuditoria({ token, config = CONFIG_VACIA, verSesiones = false, mostrarToast, onCerrar }) {
  const [registros, setRegistros] = useState([])
  const [total, setTotal] = useState(0)
  const [totalPaginas, setTotalPaginas] = useState(1)
  const [pagina, setPagina] = useState(1)
  const [filtroUsuario, setFiltroUsuario] = useState('')
  const [filtroAccion, setFiltroAccion] = useState('')
  const [cargando, setCargando] = useState(true)

  // Consulta con debounce de 300 ms (mismo ritmo que la búsqueda de guías).
  useEffect(() => {
    const t = setTimeout(async () => {
      setCargando(true)
      const params = new URLSearchParams()
      if (filtroUsuario.trim()) params.set('usuario', filtroUsuario.trim())
      if (filtroAccion) params.set('accion', filtroAccion)
      params.set('page', String(pagina))
      params.set('limit', String(LIMITE_PAGINA))
      try {
        const lista = await api(`/api/auditoria?${params}`, {}, token)
        setRegistros(lista.registros ?? [])
        setTotal(lista.total ?? 0)
        setTotalPaginas(lista.totalPaginas ?? 1)
      } catch (err) {
        mostrarToast(`Error consultando la auditoría: ${err.message}`)
      } finally {
        setCargando(false)
      }
    }, 300)
    return () => clearTimeout(t)
  }, [filtroUsuario, filtroAccion, pagina, token, mostrarToast])

  // Cambiar un filtro siempre vuelve a la primera página.
  const cambiarUsuario = (e) => {
    setFiltroUsuario(e.target.value)
    setPagina(1)
  }
  const cambiarAccion = (e) => {
    setFiltroAccion(e.target.value)
    setPagina(1)
  }

  // Catálogo de acciones visible para este rol: el superadministrador añade
  // los eventos de sesión a los de guías (badges y opciones del filtro).
  const accionesPanel = verSesiones
    ? { ...config.accionesAuditoria, ...config.accionesSesion }
    : config.accionesAuditoria

  return (
    <div className="modal-overlay" onClick={onCerrar}>
      <div
        className="modal modal-auditoria"
        role="dialog"
        aria-modal="true"
        aria-label="Registro de auditoría"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="visor-cabecera">
          <h2>Registro de auditoría</h2>
          <div className="visor-acciones">
            <button type="button" className="btn btn-ghost" onClick={onCerrar}>Cerrar</button>
          </div>
        </div>
        <p className="auditoria-intro">
          Quién hizo qué en la plataforma: sesiones y cambios sobre las guías.
        </p>
        <div className="auditoria-filtros">
          <input
            type="search"
            placeholder="Filtrar por usuario…"
            aria-label="Filtrar por usuario"
            value={filtroUsuario}
            onChange={cambiarUsuario}
          />
          <select aria-label="Filtrar por acción" value={filtroAccion} onChange={cambiarAccion}>
            <option value="">Todas las acciones</option>
            {Object.entries(accionesPanel).map(([id, def]) => (
              <option key={id} value={id}>{def.label}</option>
            ))}
          </select>
        </div>
        {cargando ? (
          <p className="cargando">Consultando el registro…</p>
        ) : registros.length === 0 ? (
          <div className="vacio">
            <p>🗂️ Ningún registro de auditoría coincide con los filtros.</p>
          </div>
        ) : (
          <ul className="auditoria-lista">
            {registros.map((r, i) => (
              <li key={`${r.fecha}-${r.usuario}-${r.accion}-${i}`} className="auditoria-registro">
                <Badge estado={r.accion} estados={accionesPanel} />
                <span className="auditoria-usuario">{r.usuario}</span>
                <span className="auditoria-fecha">{formatoFecha(r.fecha)}</span>
                {r.detalle && <span className="auditoria-detalle">{r.detalle}</span>}
              </li>
            ))}
          </ul>
        )}
        {!cargando && total > 0 && (
          <div className="paginacion">
            {totalPaginas > 1 ? (
              <>
                <button className="btn btn-small" onClick={() => setPagina(pagina - 1)} disabled={pagina <= 1}>
                  ‹ Anterior
                </button>
                <span className="paginacion-info">
                  Página {pagina} de {totalPaginas} · {total} registros
                </span>
                <button className="btn btn-small" onClick={() => setPagina(pagina + 1)} disabled={pagina >= totalPaginas}>
                  Siguiente ›
                </button>
              </>
            ) : (
              <span className="paginacion-info">{total === 1 ? '1 registro' : `${total} registros`}</span>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// Diálogo de rechazo: la coordinación devuelve la guía al borrador y deja
// por escrito el motivo, que verá el instructor en su tarjeta.
export function DialogoRechazo({ titulo, mensaje, etiqueta, onConfirmar, onCancelar }) {
  const [comentario, setComentario] = useState('')
  const [error, setError] = useState('')

  const enviar = () => {
    if (!comentario.trim()) {
      setError('el comentario de rechazo es obligatorio')
      return
    }
    onConfirmar(comentario.trim())
  }

  return (
    <div className="modal-overlay" onClick={onCancelar}>
      <div className="modal modal-confirmacion" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="confirmacion-icono peligro" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m21.73 18-8-14a2 2 0 0 0-3.46 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
            <path d="M12 9v4" />
            <path d="M12 17h.01" />
          </svg>
        </div>
        <h2>{titulo}</h2>
        <p>{mensaje}</p>
        <label>
          Comentario para el instructor *
          <textarea
            rows={3}
            value={comentario}
            onChange={(e) => { setComentario(e.target.value); setError('') }}
            placeholder="Explica qué debe corregir y por qué se rechaza la guía…"
            autoFocus
          />
        </label>
        {error && <p className="form-error">⚠ {error}</p>}
        <div className="modal-actions modal-actions-centro">
          <button type="button" className="btn btn-ghost" onClick={onCancelar}>Cancelar</button>
          <button type="button" className="btn btn-danger" onClick={enviar}>{etiqueta}</button>
        </div>
      </div>
    </div>
  )
}

// Diálogo de confirmación estilizado (identidad SENA): sustituye al confirm()
// nativo del navegador para cerrar sesión, aprobar, publicar, eliminar e
// inhabilitar.
export function Confirmacion({ titulo, mensaje, etiqueta, peligro = false, onConfirmar, onCancelar }) {
  return (
    <div className="modal-overlay" onClick={onCancelar}>
      <div className="modal modal-confirmacion" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className={`confirmacion-icono ${peligro ? 'peligro' : 'seguro'}`} aria-hidden="true">
          {peligro ? (
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m21.73 18-8-14a2 2 0 0 0-3.46 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
              <line x1="12" y1="2" x2="12" y2="11" />
            </svg>
          )}
        </div>
        <h2>{titulo}</h2>
        <p>{mensaje}</p>
        <div className="modal-actions modal-actions-centro">
          <button type="button" className="btn btn-ghost" onClick={onCancelar}>Cancelar</button>
          <button type="button" autoFocus className={`btn ${peligro ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirmar}>
            {etiqueta}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const [sesion, setSesion] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('sesion')) || null
    } catch {
      return null
    }
  })
  const [paginas, setPaginas] = useState([])
  const [stats, setStats] = useState(null)
  const [busqueda, setBusqueda] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('')
  const [pagina, setPagina] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPaginas, setTotalPaginas] = useState(1)
  const [editando, setEditando] = useState(null) // null | {} (crear) | guía
  const [cargando, setCargando] = useState(true)
  const [toast, setToast] = useState('')
  const [confirmacion, setConfirmacion] = useState(null) // null | {titulo, mensaje, etiqueta, peligro, accion}
  const [rechazo, setRechazo] = useState(null) // null | {titulo, mensaje, etiqueta, pagina}
  const [visor, setVisor] = useState(null) // null | guía mostrada en el visor GFPI-F-135
  const [auditoriaAbierta, setAuditoriaAbierta] = useState(false) // panel del registro de auditoría
  const [catalogo, setCatalogo] = useState({ programas: [], temas: {} })
  const [config, setConfig] = useState(CONFIG_VACIA)

  // El temporizador del toast vive en un ref: cada llamada cancela el
  // anterior y al desmontar se limpia (antes se apilaban y el timer de un
  // toast viejo borraba el toast nuevo antes de tiempo).
  const toastTimer = useRef(null)
  const mostrarToast = useCallback((msg) => {
    setToast(msg)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 3000)
  }, [])
  useEffect(() => () => clearTimeout(toastTimer.current), [])

  // cerrarSesion se mantiene estable: lee el token por ref para no depender
  // de sesion (que cambia cuando se refrescan los permisos).
  const sesionRef = useRef(null)
  useEffect(() => {
    sesionRef.current = sesion
  }, [sesion])
  const cerrarSesion = useCallback(() => {
    const token = sesionRef.current?.token
    if (token) api('/api/logout', { method: 'POST' }, token).catch(() => {})
    localStorage.removeItem('sesion')
    setSesion(null)
  }, [])

  // El botón pide confirmación con el diálogo estilizado; el cierre automático
  // por sesión expirada usa cerrarSesion directamente (sin preguntar).
  const solicitarCierreSesion = useCallback(() => {
    setConfirmacion({
      titulo: 'Cerrar sesión',
      mensaje: '¿Seguro que deseas salir? Tendrás que ingresar de nuevo para gestionar las guías.',
      etiqueta: 'Cerrar sesión',
      peligro: false,
      accion: () => cerrarSesion(),
    })
  }, [cerrarSesion])

  // Si la sesión guardada ya no es válida en el servidor, se descarta;
  // mientras tanto se refrescan los permisos desde la matriz del backend.
  useEffect(() => {
    if (!sesion?.token) return
    api('/api/me', {}, sesion.token)
      .then((u) => setSesion((s) => (s && s.token === sesion.token ? { ...s, ...u } : s)))
      .catch((err) => {
        if (err.status === 401) cerrarSesion()
      })
  }, [cerrarSesion, sesion?.token])

  // Catálogos y configuración compartida: una sola carga al montar.
  useEffect(() => {
    api('/api/temas')
      .then(setCatalogo)
      .catch((err) => mostrarToast(`Error cargando el catálogo de temas: ${err.message}`))
    api('/api/config')
      .then(setConfig)
      .catch((err) => mostrarToast(`Error cargando la configuración: ${err.message}`))
  }, [mostrarToast])

  const cargar = useCallback(async () => {
    setCargando(true)
    try {
      const params = new URLSearchParams()
      if (busqueda.trim()) params.set('q', busqueda.trim())
      if (filtroEstado) params.set('estado', filtroEstado)
      params.set('page', String(pagina))
      params.set('limit', String(LIMITE_PAGINA))
      const data = await api(`${API}?${params}`)
      setPaginas(data.paginas ?? [])
      setTotal(data.total ?? 0)
      setTotalPaginas(data.totalPaginas ?? 1)
      setStats(await api('/api/stats'))
    } catch (err) {
      mostrarToast(`Error: ${err.message}`)
    } finally {
      setCargando(false)
    }
  }, [busqueda, filtroEstado, pagina, mostrarToast])

  // Debounce de la búsqueda y los filtros: recarga tras 300 ms sin cambios.
  useEffect(() => {
    const t = setTimeout(cargar, 300)
    return () => clearTimeout(t)
  }, [cargar])

  // Cambiar búsqueda o filtro siempre vuelve a la primera página.
  const cambiarBusqueda = (e) => {
    setBusqueda(e.target.value)
    setPagina(1)
  }
  const cambiarFiltroEstado = (valor) => {
    setFiltroEstado(valor)
    setPagina(1)
  }

  const permisos = sesion?.permisos ?? {}

  const ejecutarInhabilitacion = async (p) => {
    const accion = p.inhabilitada ? 'habilitar' : 'inhabilitar'
    try {
      await api(`${API}/${p.id}/inhabilitar`, { method: 'POST', body: JSON.stringify({ inhabilitada: !p.inhabilitada }) }, sesion.token)
      mostrarToast(`Guía ${accion}da ✓`)
      await cargar()
    } catch (err) {
      mostrarToast(`No se pudo ${accion}: ${err.message}`)
    }
  }

  const alternarInhabilitacion = (p) => {
    // Habilitar no requiere confirmación; inhabilitar sí.
    if (p.inhabilitada) {
      ejecutarInhabilitacion(p)
      return
    }
    setConfirmacion({
      titulo: 'Inhabilitar guía',
      mensaje: `La guía "${p.titulo}" quedará sin efecto para los demás usuarios mientras esté inhabilitada.`,
      etiqueta: 'Inhabilitar',
      peligro: true,
      accion: () => ejecutarInhabilitacion(p),
    })
  }

  const guardar = async (datos) => {
    if (editando.id) {
      await api(`${API}/${editando.id}`, { method: 'PUT', body: JSON.stringify(datos) }, sesion.token)
      mostrarToast('Guía actualizada ✓')
    } else {
      await api(API, { method: 'POST', body: JSON.stringify(datos) }, sesion.token)
      mostrarToast('Guía creada ✓')
    }
    setEditando(null)
    await cargar()
  }

  const ejecutarAprobacion = async (p) => {
    try {
      await api(`${API}/${p.id}/aprobar`, { method: 'POST' }, sesion.token)
      mostrarToast('Guía aprobada ✓ — el instructor ya puede publicarla')
      await cargar()
    } catch (err) {
      mostrarToast(`No se pudo aprobar: ${err.message}`)
    }
  }

  const aprobar = (p) => {
    setConfirmacion({
      titulo: 'Aprobar guía',
      mensaje: `¿Aprobar la guía "${p.titulo}"? Quedará lista para que el instructor la publique.`,
      etiqueta: 'Aprobar',
      peligro: false,
      accion: () => ejecutarAprobacion(p),
    })
  }

  const ejecutarRechazo = async (p, comentario) => {
    setRechazo(null)
    try {
      await api(`${API}/${p.id}/devolver`, { method: 'POST', body: JSON.stringify({ comentario }) }, sesion.token)
      mostrarToast('Guía devuelta al borrador con tu comentario')
      await cargar()
    } catch (err) {
      mostrarToast(`No se pudo devolver: ${err.message}`)
    }
  }

  const rechazar = (p) => {
    const publicada = p.estado === 'publicada'
    setRechazo({
      titulo: publicada ? 'Devolver guía publicada' : 'Rechazar guía',
      mensaje: `La guía "${p.titulo}" volverá a Borrador. Deja por escrito qué debe corregir el instructor.`,
      etiqueta: publicada ? 'Devolver' : 'Rechazar',
      pagina: p,
    })
  }

  const ejecutarPublicacion = async (p) => {
    try {
      await api(`${API}/${p.id}/publicar`, { method: 'POST' }, sesion.token)
      mostrarToast('Guía publicada ✓')
      await cargar()
    } catch (err) {
      mostrarToast(`No se pudo publicar: ${err.message}`)
    }
  }

  const publicar = (p) => {
    setConfirmacion({
      titulo: 'Publicar guía',
      mensaje: `¿Publicar la guía "${p.titulo}"? Quedará visible para todos como Publicada.`,
      etiqueta: 'Publicar',
      peligro: false,
      accion: () => ejecutarPublicacion(p),
    })
  }

  const ejecutarEliminar = async (p) => {
    try {
      await api(`${API}/${p.id}`, { method: 'DELETE' }, sesion.token)
      mostrarToast('Guía eliminada')
      await cargar()
    } catch (err) {
      mostrarToast(`No se pudo eliminar: ${err.message}`)
    }
  }

  const eliminar = (p) => {
    setConfirmacion({
      titulo: 'Eliminar guía',
      mensaje: `¿Eliminar la guía "${p.titulo}"? Esta acción no se puede deshacer.`,
      etiqueta: 'Eliminar',
      peligro: true,
      accion: () => ejecutarEliminar(p),
    })
  }

  const ejecutarConfirmacion = async () => {
    const pendiente = confirmacion
    setConfirmacion(null)
    if (pendiente) await pendiente.accion()
  }

  if (!sesion) {
    return (
      <LoginScreen
        onLogin={(data) => {
          localStorage.setItem('sesion', JSON.stringify(data))
          setSesion(data)
        }}
        config={config}
      />
    )
  }

  // El instructor edita sus guías en borrador o revisión; una aprobada
  // espera su publicación (o la devolución de la coordinación).
  const puedeEditar = (p) =>
    Boolean(permisos.editar) && p.autor === sesion.usuario && p.estado !== 'publicada' && p.estado !== 'aprobada'

  return (
    <div className="app">
      <header className="header">
        <div className="header-brand">
          <div className="logo">SE</div>
          <div>
            <h1>Gestión de Páginas Pedagógicas</h1>
            <p>Servicio Nacional de Aprendizaje · SENA</p>
          </div>
        </div>
        <div className="header-sesion">
          <div className="usuario-info">
            <span className="usuario-nombre">{sesion.nombre}</span>
            <BadgeRol rol={sesion.rol} roles={config.roles} />
          </div>
          {permisos.crear && (
            <button
              className="btn btn-primary"
              onClick={() => setEditando({})}
            >
              ＋ Nueva guía
            </button>
          )}
          {permisos.auditoria && (
            <button className="btn-auditoria" onClick={() => setAuditoriaAbierta(true)}>
              <span className="btn-salir-icono" aria-hidden="true">📋</span>
              Auditoría
            </button>
          )}
          <button className="btn-salir" onClick={solicitarCierreSesion}>
            <span className="btn-salir-icono" aria-hidden="true">⏻</span>
            Cerrar sesión
          </button>
        </div>
      </header>

      <main>
        <Dashboard stats={stats} estados={config.estados} />

        <div className="toolbar">
          <input
            className="search"
            type="search"
            placeholder="Buscar por tema, descripción o etiqueta…"
            value={busqueda}
            onChange={cambiarBusqueda}
          />
          <div className="filtros">
            <button
              className={`chip ${!filtroEstado ? 'chip-activo' : ''}`}
              onClick={() => cambiarFiltroEstado('')}
            >
              Todas
            </button>
            {Object.entries(config.estados).map(([k, v]) => (
              <button
                key={k}
                className={`chip ${filtroEstado === k ? 'chip-activo' : ''}`}
                onClick={() => cambiarFiltroEstado(filtroEstado === k ? '' : k)}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        {cargando ? (
          <p className="cargando">Cargando guías…</p>
        ) : paginas.length === 0 ? (
          <div className="vacio">
            <p>📚 No hay guías pedagógicas que coincidan con la búsqueda.</p>
          </div>
        ) : (
          <div className="grid">
            {paginas.map((p) => (
              <article key={p.id} className={`card ${p.inhabilitada ? 'card-inhabilitada' : ''}`}>
                <div className="card-head">
                  <div className="card-badges">
                    <Badge estado={p.estado} estados={config.estados} />
                    {p.inhabilitada && <span className="badge-inhabilitada">Inhabilitada</span>}
                  </div>
                  <span className="programa">{p.programa}</span>
                </div>
                <h3>{p.titulo}</h3>
                <p className="descripcion">{p.descripcion}</p>
                {p.etiquetas?.length > 0 && (
                  <div className="tags">
                    {p.etiquetas.map((t) => (
                      <span key={t} className="tag">#{t}</span>
                    ))}
                  </div>
                )}
                {p.comentario && p.estado === 'borrador' && (
                  <div className="comentario-coordinacion">
                    <strong>↩ Devuelta por la coordinación:</strong> {p.comentario}
                  </div>
                )}
                <div className="card-foot">
                  <span className="autor">👤 {p.autorNombre || p.autor}</span>
                  <div className="acciones">
                    <button className="btn btn-small" onClick={() => setVisor(p)}>
                      Ver
                    </button>
                    {permisos.inhabilitar ? (
                      <>
                        <button
                          className={`btn btn-small ${p.inhabilitada ? 'btn-habilitar' : 'btn-danger'}`}
                          onClick={() => alternarInhabilitacion(p)}
                        >
                          {p.inhabilitada ? 'Habilitar' : 'Inhabilitar'}
                        </button>
                        <button className="btn btn-small btn-danger" onClick={() => eliminar(p)}>
                          Eliminar
                        </button>
                      </>
                    ) : permisos.aprobar ? (
                      <>
                        {!p.inhabilitada && p.estado === 'revision' && (
                          <>
                            <button className="btn btn-small btn-primary" onClick={() => aprobar(p)}>
                              Aprobar
                            </button>
                            <button className="btn btn-small btn-danger" onClick={() => rechazar(p)}>
                              Rechazar
                            </button>
                          </>
                        )}
                        {!p.inhabilitada && p.estado === 'publicada' && (
                          <button className="btn btn-small btn-danger" onClick={() => rechazar(p)}>
                            Devolver
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        {puedeEditar(p) && !p.inhabilitada && (
                          <button className="btn btn-small" onClick={() => setEditando({ ...p, etiquetas: p.etiquetas?.join(', ') })}>
                            Editar
                          </button>
                        )}
                        {permisos.publicar && !p.inhabilitada && p.estado === 'aprobada' && p.autor === sesion.usuario && (
                          <button className="btn btn-small btn-primary" onClick={() => publicar(p)}>
                            Publicar
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {!cargando && total > 0 && (
          <div className="paginacion">
            {totalPaginas > 1 ? (
              <>
                <button className="btn btn-small" onClick={() => setPagina(pagina - 1)} disabled={pagina <= 1}>
                  ‹ Anterior
                </button>
                <span className="paginacion-info">
                  Página {pagina} de {totalPaginas} · {total} guías
                </span>
                <button className="btn btn-small" onClick={() => setPagina(pagina + 1)} disabled={pagina >= totalPaginas}>
                  Siguiente ›
                </button>
              </>
            ) : (
              <span className="paginacion-info">{total === 1 ? '1 guía' : `${total} guías`}</span>
            )}
          </div>
        )}
      </main>

      {editando && (
        <AsistenteGuia
          inicial={editando.id ? editando : null}
          catalogo={catalogo}
          sesion={sesion}
          config={config}
          onGuardar={guardar}
          onCerrar={() => setEditando(null)}
        />
      )}

      {confirmacion && (
        <Confirmacion
          titulo={confirmacion.titulo}
          mensaje={confirmacion.mensaje}
          etiqueta={confirmacion.etiqueta}
          peligro={confirmacion.peligro}
          onConfirmar={ejecutarConfirmacion}
          onCancelar={() => setConfirmacion(null)}
        />
      )}

      {rechazo && (
        <DialogoRechazo
          titulo={rechazo.titulo}
          mensaje={rechazo.mensaje}
          etiqueta={rechazo.etiqueta}
          onConfirmar={(comentario) => ejecutarRechazo(rechazo.pagina, comentario)}
          onCancelar={() => setRechazo(null)}
        />
      )}

      {visor && <VisorGuia guia={visor} onCerrar={() => setVisor(null)} />}

      {auditoriaAbierta && (
        <PanelAuditoria
          token={sesion.token}
          config={config}
          verSesiones={sesion.rol === 'superadmin'}
          mostrarToast={mostrarToast}
          onCerrar={() => setAuditoriaAbierta(false)}
        />
      )}

      {toast && <div className="toast">{toast}</div>}

      <footer className="footer">
        Plataforma de gestión de ambientes de aprendizaje · Formación profesional integral
      </footer>
    </div>
  )
}
