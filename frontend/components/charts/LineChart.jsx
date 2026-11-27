"use client";

import dynamic from "next/dynamic";

import { EMPTY_CHART_LIST } from "./chartTokens";
import ChartDataTable from "./ChartDataTable";
import ChartFrame from "./ChartFrame";

const LineImpl = dynamic(() => import("./nivo/LineImpl"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
  ),
});

/**
 * Serie temporal sobre Nivo. `data` usa el shape de Nivo:
 * `[{ id: "2026-01", data: [{ x: "Enero", y: 120 }] }]`.
 *
 * La tabla accesible se aplana a una fila por punto, con la serie como columna.
 */
export default function LineChart({
  title,
  subtitle,
  source,
  asOf,
  height = "md",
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
    data.flatMap((serie) =>
      (serie.data ?? []).map((point) => ({
        id: `${serie.id}-${point.x}`,
        serie: serie.id,
        periodo: point.x,
        valor: point.y,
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
      <LineImpl data={data} {...chartProps} />
    </ChartFrame>
  );
}
