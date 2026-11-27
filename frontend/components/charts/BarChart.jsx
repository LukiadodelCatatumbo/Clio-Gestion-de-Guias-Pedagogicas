"use client";

import dynamic from "next/dynamic";

import { EMPTY_CHART_LIST } from "./chartTokens";
import ChartDataTable from "./ChartDataTable";
import ChartFrame from "./ChartFrame";

const BarImpl = dynamic(() => import("./nivo/BarImpl"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
  ),
});

/**
 * Barras verticales (agrupadas o apiladas) sobre Nivo.
 *
 * Carga diferida: el módulo de Nivo no entra en el bundle inicial ni se
 * renderiza en el servidor. La tabla accesible se arma con `columns` sobre
 * `data`; para un shape distinto, pasar `rows` explícito.
 */
export default function BarChart({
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
  indexBy = "label",
  keys = EMPTY_CHART_LIST,
  ...chartProps
}) {
  const tableRows =
    rows ??
    data.map((row, position) => ({
      ...row,
      id: row.id ?? `${row[indexBy]}-${position}`,
    }));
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
      <BarImpl data={data} indexBy={indexBy} keys={keys} {...chartProps} />
    </ChartFrame>
  );
}
