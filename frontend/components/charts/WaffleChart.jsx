"use client";

import dynamic from "next/dynamic";

import { EMPTY_CHART_LIST } from "./chartTokens";
import ChartDataTable from "./ChartDataTable";
import ChartFrame from "./ChartFrame";

const WaffleImpl = dynamic(() => import("./nivo/WaffleImpl"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
  ),
});

/**
 * Composición "waffle" sobre Nivo. `data` usa el shape del paquete:
 * `[{ id, label, value }]`; el `total` lo calcula la implementación.
 *
 * Sirve para parte-todo con un total pequeño y contable. Con totales grandes
 * el grid se vuelve ilegible: en ese caso usar `BarChart` apilado.
 */
export default function WaffleChart({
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
    data.map((item, position) => ({
      ...item,
      id: item.id ?? `${item.label ?? position}-${position}`,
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
      <WaffleImpl data={data} {...chartProps} />
    </ChartFrame>
  );
}
