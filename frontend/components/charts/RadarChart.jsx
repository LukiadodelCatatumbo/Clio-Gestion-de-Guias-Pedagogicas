"use client";

import dynamic from "next/dynamic";

import { EMPTY_CHART_LIST } from "./chartTokens";
import ChartDataTable from "./ChartDataTable";
import ChartFrame from "./ChartFrame";

const RadarImpl = dynamic(() => import("./nivo/RadarImpl"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
  ),
});

/**
 * Radar comparativo sobre Nivo. `data` usa el shape del paquete:
 * `[{ dimension: "Gestión", A: 12, B: 8 }]` y `keys` lista las series (A, B…).
 *
 * La tabla accesible aplana la matriz dimensión × serie para publicar cada
 * valor por separado.
 */
export default function RadarChart({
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
  indexBy = "dimension",
  keys = EMPTY_CHART_LIST,
  ...chartProps
}) {
  const tableRows =
    rows ??
    data.flatMap((datum) =>
      keys.map((key) => ({
        id: `${datum[indexBy]}-${key}`,
        dimension: datum[indexBy],
        serie: key,
        valor: datum[key],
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
      <RadarImpl data={data} indexBy={indexBy} keys={keys} {...chartProps} />
    </ChartFrame>
  );
}
