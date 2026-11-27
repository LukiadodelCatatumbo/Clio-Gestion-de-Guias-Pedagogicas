"use client";

import dynamic from "next/dynamic";

import { EMPTY_CHART_LIST } from "./chartTokens";
import ChartDataTable from "./ChartDataTable";
import ChartFrame from "./ChartFrame";

const BulletImpl = dynamic(() => import("./nivo/BulletImpl"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
  ),
});

/**
 * Bullet chart sobre Nivo: una medida contra un objetivo y sus rangos de
 * referencia. `data` usa el shape del paquete:
 * `[{ id, title, ranges: [100, 70, 40], measures: [55] }]` con los rangos de
 * mayor a menor.
 *
 * La tabla accesible publica la primera medida de cada fila.
 */
export default function BulletChart({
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
    data.map((item) => ({
      id: item.id,
      label: item.title ?? item.id,
      value: item.measures?.[0] ?? null,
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
      <BulletImpl data={data} {...chartProps} />
    </ChartFrame>
  );
}
