"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Inbox, Loader2 } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { PageHeading } from "@/components/common/PageHeading";
import { PantallaCargando } from "@/components/common/PantallaCargando";
import { StandardInput } from "@/components/common/StandardInput";
import { ConfigBadge } from "@/components/app/ConfigBadge";
import { appConfig } from "@/src/config/app.config";
import { useAuth } from "@/src/context/AuthContext";
import { formatoFecha, listarAuditoria } from "@/src/services/api";

const columnasAuditoria =
  "grid grid-cols-[minmax(9rem,auto)_minmax(7rem,1fr)_minmax(10rem,1.2fr)_minmax(12rem,1fr)_minmax(14rem,2fr)] items-center gap-x-4";

/**
 * Registro de auditoría (GET /api/auditoria, permiso "auditoria": coordinación
 * y superadmin) como página completa: filtros por usuario y acción con
 * debounce, fechas legibles (es-CO) y paginación servida por el backend. Las
 * etiquetas y colores de cada acción vienen del catálogo de /api/config
 * (accionesAuditoria y accionesSesion). El servidor decide qué eventos ve cada
 * rol: la coordinación sigue el flujo de las guías y solo el superadministrador
 * recibe además los eventos de sesión (verSesiones).
 */
export default function AuditoriaPage() {
  const { sesion, sesionCargada, permisos, config, verificando } = useAuth();
  const router = useRouter();
  const [registros, setRegistros] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [pagina, setPagina] = useState(1);
  const [filtroUsuario, setFiltroUsuario] = useState("");
  const [filtroAccion, setFiltroAccion] = useState("");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const verSesiones = sesion?.rol === "superadmin";

  // Guard de sesión y de permiso: la auditoría solo existe para quien trae la
  // acción "auditoria" en la matriz del backend.
  useEffect(() => {
    if (sesionCargada && !verificando && !sesion) router.replace(appConfig.routes.login);
  }, [sesionCargada, verificando, sesion, router]);

  useEffect(() => {
    if (!sesionCargada || verificando || !sesion) return;
    if (!permisos.auditoria) router.replace(appConfig.routes.home);
  }, [sesionCargada, verificando, sesion, permisos, router]);

  // Consulta con debounce de 300 ms (mismo ritmo que la búsqueda de guías).
  useEffect(() => {
    if (!sesion?.token) return;
    const t = setTimeout(async () => {
      setCargando(true);
      setError("");
      try {
        const lista = await listarAuditoria(
          {
            usuario: filtroUsuario,
            accion: filtroAccion,
            page: pagina,
            limit: appConfig.listado.limiteAuditoria,
          },
          sesion.token,
        );
        setRegistros(lista.registros ?? []);
        setTotal(lista.total ?? 0);
        setTotalPaginas(lista.totalPaginas ?? 1);
      } catch (err) {
        setError(`Error consultando la auditoría: ${err.message}`);
      } finally {
        setCargando(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [filtroUsuario, filtroAccion, pagina, sesion?.token]);

  // Cambiar un filtro siempre vuelve a la primera página.
  const cambiarUsuario = useCallback((e) => {
    setFiltroUsuario(e.target.value);
    setPagina(1);
  }, []);
  const cambiarAccion = useCallback((e) => {
    setFiltroAccion(e.target.value);
    setPagina(1);
  }, []);

  if (!sesionCargada || verificando || !sesion || !permisos.auditoria) {
    return <PantallaCargando mensaje="Cargando…" />;
  }

  // Catálogo de acciones visible para este rol: el superadministrador añade
  // los eventos de sesión a los de guías (badges y opciones del filtro).
  const accionesPanel = verSesiones
    ? { ...config.accionesAuditoria, ...config.accionesSesion }
    : config.accionesAuditoria;

  return (
    <DashboardShell>
      <PageHeading
        navHref="/auditoria"
        title="Registro de auditoría"
        subtitle="Quién hizo qué en la plataforma: sesiones y cambios sobre las guías."
      />

      <div className="flex flex-col sm:flex-row sm:items-end gap-3 mb-4">
        <div className="w-full sm:w-64">
          <StandardInput
            type="search"
            label="Filtrar por usuario"
            placeholder="Filtrar por usuario…"
            aria-label="Filtrar por usuario"
            value={filtroUsuario}
            onChange={cambiarUsuario}
          />
        </div>
        <div className="w-full sm:w-56">
          <label
            htmlFor="filtro-accion"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300 select-none"
          >
            Acción
          </label>
          <select
            id="filtro-accion"
            aria-label="Filtrar por acción"
            value={filtroAccion}
            onChange={cambiarAccion}
            className="mt-1.5 w-full min-h-[44px] md:min-h-[2.8125rem] px-3 py-2 rounded-[8px] bg-[#F9FAFB] dark:bg-[#1A2332] text-slate-900 dark:text-slate-100 text-sm border border-[#E5E7EB] dark:border-[#374151] hover:border-slate-400 dark:hover:border-slate-500 focus:outline-none focus:ring-2 focus:ring-[#39A900] cursor-pointer"
          >
            <option value="">Todas las acciones</option>
            {Object.entries(accionesPanel).map(([idAccion, def]) => (
              <option key={idAccion} value={idAccion}>
                {def.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <p role="alert" className="mb-4 text-sm font-medium text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}

      <section
        aria-label="Registros de auditoría"
        aria-busy={cargando}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden"
      >
        {cargando ? (
          <div className="p-12 flex items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
            <Loader2 className="size-5 animate-spin" aria-hidden="true" />
            <span className="text-sm font-medium">Consultando el registro…</span>
          </div>
        ) : registros.length === 0 ? (
          <div className="p-12 flex flex-col items-center justify-center gap-2 text-slate-400 dark:text-slate-500">
            <div className="size-10 rounded-2xl bg-slate-100 dark:bg-slate-800/80 flex items-center justify-center shadow-2xs">
              <Inbox className="size-5" aria-hidden="true" />
            </div>
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Ningún registro de auditoría coincide con los filtros.
            </span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[760px]">
              <div
                className={`${columnasAuditoria} px-4 py-3 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[0.6875rem] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300`}
              >
                <span>Acción</span>
                <span>Usuario</span>
                <span>Rol del usuario</span>
                <span>Fecha</span>
                <span>Detalle</span>
              </div>

              <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {registros.map((r, i) => (
                  <li
                    key={`${r.fecha}-${r.usuario}-${r.accion}-${i}`}
                    className={`${columnasAuditoria} px-4 py-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors motion-reduce:transition-none`}
                  >
                    <div className="min-w-0">
                      <ConfigBadge estado={r.accion} definiciones={accionesPanel} />
                    </div>
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                      {r.usuario}
                    </span>
                    <span className="text-xs text-slate-600 dark:text-slate-300 truncate">
                      {config.roles?.[r.rol] || r.rol || "—"}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {formatoFecha(r.fecha)}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 min-w-0 truncate">
                      {r.detalle || "—"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {!cargando && total > 0 && (
          <nav
            aria-label="Paginación de auditoría"
            className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs sm:text-sm select-none"
          >
            <span className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
              {totalPaginas > 1
                ? `Página ${pagina} de ${totalPaginas} · ${total} registros`
                : total === 1
                  ? "1 registro"
                  : `${total} registros`}
            </span>
            {totalPaginas > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPagina(pagina - 1)}
                  disabled={pagina <= 1}
                  aria-label="Página anterior"
                  className="inline-flex items-center gap-1 min-h-[44px] md:min-h-0 md:h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-[#39A900] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer text-xs font-bold"
                >
                  <ChevronLeft className="size-4" aria-hidden="true" /> Anterior
                </button>
                <button
                  type="button"
                  onClick={() => setPagina(pagina + 1)}
                  disabled={pagina >= totalPaginas}
                  aria-label="Página siguiente"
                  className="inline-flex items-center gap-1 min-h-[44px] md:min-h-0 md:h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-[#39A900] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer text-xs font-bold"
                >
                  Siguiente <ChevronRight className="size-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </nav>
        )}
      </section>
    </DashboardShell>
  );
}
