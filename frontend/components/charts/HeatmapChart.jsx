"use client";

import dynamic from "next/dynamic";

import { EMPTY_CHART_LIST } from "./chartTokens";
import ChartDataTable from "./ChartDataTable";
import ChartFrame from "./ChartFrame";

const HeatmapImpl = dynamic(() => import("./nivo/HeatmapImpl"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
  ),
});

/**
 * Heatmap de distribución bidimensional sobre Nivo. `data` usa el shape de
 * Nivo: `[{ id: "Lunes", data: [{ x: "06:00", y: 42 }] }]`.
 *
 * Reemplaza el heatmap armado a mano que vivía en los primitivos territoriales.
 */
export default function HeatmapChart({
  title,
  subtitle,
  source,
  asOf,
  height = "lg",
  state,
  emptyMessage,
  errorMessage,
  ariaLabel,
  actions,
  footer,
  caption,
  columns,
  rows,
  data = EMPTY_CHART_LIST,
  ...chartProps
}) {
  const tableRows =
    rows ??
    data.flatMap((row) =>
      (row.data ?? []).map((cell) => ({
        id: `${row.id}-${cell.x}`,
        fila: row.id,
        columna: cell.x,
        valor: cell.y,
      })),
    );

  const resolvedState = state ?? (data.length ? "ready" : "empty");

  return (
    <ChartFrame
      title={title}
      subtitle={subtitle}
      source={source}
      asOf={asOf}
      height={height}
      state={resolvedState}
      emptyMessage={emptyMessage}
      errorMessage={errorMessage}
      ariaLabel={ariaLabel}
      actions={actions}
      footer={footer}
      dataTable={
        <ChartDataTable
          caption={caption ?? subtitle ?? title}
          columns={columns}
          rows={tableRows}
        />
      }
    >
      <HeatmapImpl data={data} {...chartProps} />
    </ChartFrame>
  );
}
