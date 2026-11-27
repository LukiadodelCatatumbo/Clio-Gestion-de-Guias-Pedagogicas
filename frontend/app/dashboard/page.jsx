"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  CornerUpLeft,
  FileText,
  Loader2,
  Pencil,
  Send,
  Undo2,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { PageHeading } from "@/components/common/PageHeading";
import { ReusableTable } from "@/components/common/ReusableTable";
import { TableRowIconButton } from "@/components/common/TableRowIconButton";
import { KpiStatCard } from "@/components/common/KpiStatCard";
import DonutChart from "@/components/charts/DonutChart";
import RankingBarChart from "@/components/charts/RankingBarChart";
import { useConfirm } from "@/components/providers/ConfirmProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { ConfigBadge } from "@/components/app/ConfigBadge";
import {
  accionesDisponibles,
  mensajeConfirmacion,
} from "@/components/app/accionesGuia";
import { DialogoRechazo } from "@/components/app/DialogoRechazo";
import { appConfig } from "@/src/config/app.config";
import { useAuth } from "@/src/context/AuthContext";
import {
  aprobarGuia,
  devolverGuia,
  eliminarGuia,
  inhabilitarGuia,
  listarGuias,
  obtenerStats,
  publicarGuia,
} from "@/src/services/api";

export default function DashboardPage() {
  const { sesion, permisos, config, catalogo, verificando } = useAuth();
  const router = useRouter();
  const { confirm } = useConfirm();
  const { toast } = useToast();

  const [guias, setGuias] = useState([]);
  const [stats, setStats] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [rechazo, setRechazo] = useState(null); // null | { guia, titulo, mensaje, etiqueta }

  // Guard de sesión (cliente): sin sesión activa se desvía al login.
  useEffect(() => {
    if (!verificando && !sesion) router.replace(appConfig.routes.login);
  }, [verificando, sesion, router]);

  const notificar = useCallback(
    (mensaje, variante = "success") => {
      toast({
        title: variante === "success" ? "Listo" : "Atención",
        message: mensaje,
        variant: variante,
      });
    },
    [toast],
  );

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const [lista, estadisticas] = await Promise.all([
        listarGuias({ limit: appConfig.listado.limiteMaximo }),
        obtenerStats(),
      ]);
      setGuias(lista.paginas ?? []);
      setStats(estadisticas);
    } catch (err) {
      notificar(`Error cargando las guías: ${err.message}`, "error");
    } finally {
      setCargando(false);
    }
  }, [notificar]);

  useEffect(() => {
    if (!sesion) return;
    cargar();
  }, [sesion, cargar]);

  // ---- Acciones por tarjeta (misma semántica y mensajes del front original) ----
  const ejecutarInhabilitacion = useCallback(
    async (p) => {
      const accion = p.inhabilitada ? "habilitar" : "inhabilitar";
      try {
        await inhabilitarGuia(p.id, !p.inhabilitada, sesion.token);
        notificar(`Guía ${accion}da`);
        await cargar();
      } catch (err) {
        notificar(`No se pudo ${accion}: ${err.message}`, "error");
      }
    },
    [sesion, notificar, cargar],
  );

  const ejecutarAccion = useCallback(
    async (id, p) => {
      switch (id) {
        case "aprobar":
          try {
            await aprobarGuia(p.id, sesion.token);
            notificar("Guía aprobada: el instructor ya puede publicarla");
            await cargar();
          } catch (err) {
            notificar(`No se pudo aprobar: ${err.message}`, "error");
          }
          break;
        case "publicar":
          try {
            await publicarGuia(p.id, sesion.token);
            notificar("Guía publicada");
            await cargar();
          } catch (err) {
            notificar(`No se pudo publicar: ${err.message}`, "error");
          }
          break;
        case "eliminar":
          try {
            await eliminarGuia(p.id, sesion.token);
            notificar("Guía eliminada");
            await cargar();
          } catch (err) {
            notificar(`No se pudo eliminar: ${err.message}`, "error");
          }
          break;
        case "inhabilitar":
        case "habilitar":
          await ejecutarInhabilitacion(p);
          break;
        default:
          break;
      }
    },
    [sesion, notificar, cargar, ejecutarInhabilitacion],
  );

  const pedirAccion = useCallback(
    async (accion, guia) => {
      if (accion.href) {
        router.push(accion.href);
        return;
      }
      if (accion.requiereComentario) {
        const publicada = guia.estado === "publicada";
        setRechazo({
          guia,
          titulo: publicada ? "Devolver guía publicada" : "Rechazar guía",
          mensaje: `La guía "${guia.titulo}" volverá a Borrador. Deja por escrito qué debe corregir el instructor.`,
          etiqueta: publicada ? "Devolver" : "Rechazar",
        });
        return;
      }
      if (accion.requiereConfirmacion) {
        const opciones = mensajeConfirmacion(accion.id, guia);
        if (!opciones) return;
        const aceptado = await confirm(opciones);
        if (aceptado) await ejecutarAccion(accion.id, guia);
        return;
      }
      await ejecutarAccion(accion.id, guia);
    },
    [router, confirm, ejecutarAccion],
  );

  const ejecutarRechazo = useCallback(
    async (p, comentario) => {
      setRechazo(null);
      try {
        await devolverGuia(p.id, comentario, sesion.token);
        notificar("Guía devuelta al borrador con tu comentario");
        await cargar();
      } catch (err) {
        notificar(`No se pudo devolver: ${err.message}`, "error");
      }
    },
    [sesion, notificar, cargar],
  );

  // ---- Columnas de la tabla Two-Tier (memoizadas: ReusableTable memoiza las filas) ----
  // Los programas con guías salen de /api/stats; el catálogo completo de
  // temas (/api/temas) aporta los programas formativos disponibles.
  const programasOptions = useMemo(() => {
    const programas = new Set([
      ...Object.keys(stats?.porPrograma ?? {}),
      ...(catalogo?.programas ?? []),
    ]);
    return [...programas];
  }, [stats, catalogo]);

  const columnas = useMemo(
    () => [
      {
        key: "estado",
        title: "Estado",
        filterable: true,
        filterOptions: Object.entries(config.estados).map(([k, v]) => ({
          value: k,
          label: v.label,
        })),
        render: (row) => (
          <div className="flex items-center gap-2 flex-wrap">
            <ConfigBadge estado={row.estado} definiciones={config.estados} />
            {row.inhabilitada && (
              <span className="inline-flex items-center rounded-full border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-xs font-bold text-slate-600 dark:text-slate-300">
                Inhabilitada
              </span>
            )}
          </div>
        ),
      },
      { key: "titulo", title: "Tema" },
      {
        key: "programa",
        title: "Programa de formación",
        filterable: true,
        filterOptions: programasOptions.map((p) => ({ value: p, label: p })),
      },
      { key: "autor", title: "Autor", render: (row) => row.autorNombre || row.autor },
      {
        key: "etiquetas",
        title: "Etiquetas",
        render: (row) =>
          row.etiquetas?.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {row.etiquetas.map((t) => (
                <span
                  key={t}
                  className="rounded-full bg-[#39A900]/10 text-[#2D8600] dark:text-emerald-300 border border-[#39A900]/25 px-2 py-0.5 text-[0.6875rem] font-bold"
                >
                  #{t}
                </span>
              ))}
            </div>
          ) : (
            "—"
          ),
      },
      {
        key: "comentario",
        title: "Devolución de coordinación",
        render: (row) =>
          row.comentario && row.estado === "borrador" ? (
            <span className="inline-flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400 font-medium">
              <CornerUpLeft className="size-3.5 shrink-0" aria-hidden="true" /> {row.comentario}
            </span>
          ) : (
            "—"
          ),
      },
      {
        key: "acciones",
        title: "Acciones",
        headerClassName: "text-right",
        render: (row) => {
          if (cargando) {
            return <Loader2 className="size-4 animate-spin text-slate-400" aria-hidden="true" />;
          }
          const lista = accionesDisponibles(row, permisos, sesion);
          return (
            <div className="flex items-center justify-end gap-1.5">
              {lista.map((a) => (
                <TableRowIconButton
                  key={a.id}
                  icon={a.icon}
                  label={a.label}
                  variant={a.variant}
                  onClick={() => pedirAccion(a, row)}
                />
              ))}
            </div>
          );
        },
      },
    ],
    [config.estados, programasOptions, permisos, sesion, cargando, pedirAccion],
  );

  if (verificando || !sesion) {
    return (
      <div className="min-h-screen grid place-items-center bg-slate-50 dark:bg-slate-950">
        <Loader2 className="size-8 animate-spin text-[#39A900]" aria-hidden="true" />
        <span className="sr-only">Cargando sesión…</span>
      </div>
    );
  }

  const kpis = [
    { title: "Total de guías", value: stats?.total ?? 0, icon: FileText },
    {
      title: config.estados.publicada?.label ?? "Publicadas",
      value: stats?.porEstado?.publicada ?? 0,
      icon: Send,
    },
    {
      title: config.estados.aprobada?.label ?? "Aprobadas",
      value: stats?.porEstado?.aprobada ?? 0,
      icon: CheckCircle2,
    },
    {
      title: config.estados.revision?.label ?? "En revisión",
      value: stats?.porEstado?.revision ?? 0,
      icon: Undo2,
    },
    {
      title: config.estados.borrador?.label ?? "Borradores",
      value: stats?.porEstado?.borrador ?? 0,
      icon: Pencil,
    },
  ];

  const datosDona = Object.entries(stats?.porEstado ?? {}).map(([k, v]) => ({
    id: config.estados[k]?.label ?? k,
    label: config.estados[k]?.label ?? k,
    value: v,
  }));
  const datosRanking = Object.entries(stats?.porPrograma ?? {}).map(([programa, v]) => ({
    label: programa,
    value: v,
  }));

  return (
    <DashboardShell>
      <PageHeading
        navHref="/dashboard"
        title="Panel de guías pedagógicas"
        subtitle="Gestión de guías de aprendizaje · flujo borrador → revisión → aprobada → publicada"
      />

      <section
        aria-label="Indicadores del flujo"
        className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4 mb-6"
      >
        {kpis.map((k) => (
          <KpiStatCard key={k.title} title={k.title} value={k.value} icon={k.icon} />
        ))}
      </section>

      <section aria-label="Analítica de guías" className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <DonutChart
          title="Guías por estado del flujo"
          subtitle="Composición del acervo según la matriz de estados del backend"
          source="remote"
          data={datosDona}
          emptyMessage="Aún no hay guías para graficar."
          ariaLabel="Distribución de guías por estado"
        />
        <RankingBarChart
          title="Guías por programa de formación"
          subtitle="Ranking de programas con más guías registradas"
          source="remote"
          data={datosRanking}
          emptyMessage="Aún no hay guías para graficar."
          ariaLabel="Ranking de guías por programa"
        />
      </section>

      <ReusableTable
        title="Listado de guías"
        subtitle="Ver, editar y gestionar el flujo de cada guía (las acciones dependen de tu rol)"
        data={guias}
        columns={columnas}
        isLoading={cargando}
        searchPlaceholder="Buscar por tema, descripción, autor o etiqueta…"
        emptyTitle="No hay guías pedagógicas"
        emptyDescription="Crea la primera guía con el botón Nueva guía, o ajusta los filtros de búsqueda."
        onAdd={permisos.crear ? () => router.push(appConfig.routes.nuevaGuia) : undefined}
        addLabel="Nueva guía"
        canAdd={permisos.crear}
      />

      {rechazo && (
        <DialogoRechazo
          titulo={rechazo.titulo}
          mensaje={rechazo.mensaje}
          etiqueta={rechazo.etiqueta}
          onConfirmar={(comentario) => ejecutarRechazo(rechazo.guia, comentario)}
          onCancelar={() => setRechazo(null)}
        />
      )}
    </DashboardShell>
  );
}
