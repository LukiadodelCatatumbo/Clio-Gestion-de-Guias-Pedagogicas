"use client";

import dynamic from "next/dynamic";

import { EMPTY_CHART_LIST } from "./chartTokens";
import ChartDataTable from "./ChartDataTable";
import ChartFrame from "./ChartFrame";

const FunnelImpl = dynamic(() => import("./nivo/FunnelImpl"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
  ),
});

/**
 * Embudo de conversión sobre Nivo. `data` usa el shape del paquete:
 * `[{ id, label, value }]` y debe venir ordenado del paso más amplio al más
 * estrecho; el orden es la información.
 */
export default function FunnelChart({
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
      <FunnelImpl data={data} {...chartProps} />
    </ChartFrame>
  );
}
