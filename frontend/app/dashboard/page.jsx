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
import { PantallaCargando } from "@/components/common/PantallaCargando";
import { ReusableTable } from "@/components/common/ReusableTable";
import { TableRowIconButton } from "@/components/common/TableRowIconButton";
import { KpiStatCard } from "@/components/common/KpiStatCard";
import DonutChart from "@/components/charts/DonutChart";
import RankingBarChart from "@/components/charts/RankingBarChart";
import { ConfigBadge } from "@/components/app/ConfigBadge";
import { BadgeInhabilitada } from "@/components/app/BadgeInhabilitada";
import { accionesDisponibles } from "@/components/app/accionesGuia";
import { DialogoRechazo } from "@/components/app/DialogoRechazo";
import { useAccionesGuia } from "@/components/app/useAccionesGuia";
import { appConfig } from "@/src/config/app.config";
import { useAuth } from "@/src/context/AuthContext";
import { listarGuias, obtenerStats } from "@/src/services/api";

export default function DashboardPage() {
  const { sesion, sesionCargada, permisos, config, catalogo, verificando } = useAuth();
  const router = useRouter();

  const [guias, setGuias] = useState([]);
  const [stats, setStats] = useState(null);
  const [cargando, setCargando] = useState(true);

  // Guard de sesión (cliente): sin sesión activa se desvía al login.
  useEffect(() => {
    if (sesionCargada && !verificando && !sesion) router.replace(appConfig.routes.login);
  }, [sesionCargada, verificando, sesion, router]);

  // Acciones sobre guías compartidas con el visor de detalle: mismos
  // mensajes, misma confirmación normativa y mismo diálogo de rechazo.
  const { notificar, rechazo, pedirAccion, ejecutarRechazo, cerrarRechazo } = useAccionesGuia({
    sesion,
    recargar: () => cargar(),
    navegar: (href) => router.push(href),
  });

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
            {row.inhabilitada && <BadgeInhabilitada />}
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

  if (!sesionCargada || verificando || !sesion) {
    return <PantallaCargando mensaje="Cargando sesión…" />;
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
        data={guias}
        columns={columnas}
        isLoading={cargando}
        searchPlaceholder="Buscar por tema, descripción, autor o etiqueta…"
        emptyTitle="No hay guías pedagógicas"
        emptyDescription="Crea la primera guía con el botón Nueva guía, o ajusta los filtros de búsqueda."
        onAdd={permisos.crear ? () => router.push(appConfig.routes.nuevaGuia) : undefined}
        addLabel="Nueva guía"
      />

      {rechazo && (
        <DialogoRechazo
          titulo={rechazo.titulo}
          mensaje={rechazo.mensaje}
          etiqueta={rechazo.etiqueta}
          onConfirmar={ejecutarRechazo}
          onCancelar={cerrarRechazo}
        />
      )}
    </DashboardShell>
  );
}
