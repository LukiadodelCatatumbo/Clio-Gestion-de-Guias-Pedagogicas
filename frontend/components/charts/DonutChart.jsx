"use client";

import dynamic from "next/dynamic";

import { EMPTY_CHART_LIST } from "./chartTokens";
import ChartDataTable from "./ChartDataTable";
import ChartFrame from "./ChartFrame";

const PieImpl = dynamic(() => import("./nivo/PieImpl"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
  ),
});

/**
 * Dona de composición sobre Nivo. `data` usa el shape de Nivo:
 * `[{ id: "Aprendiz", label: "Aprendiz", value: 120 }]`.
 *
 * Solo para composiciones de cinco categorías o menos que suman un total.
 * Para más categorías usar `RankingBarChart` (el otro wrapper vivo).
 */
export default function DonutChart({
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
  const tableRows = rows ?? data.map((slice) => ({ id: slice.id, ...slice }));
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
      <PieImpl data={data} {...chartProps} />
    </ChartFrame>
  );
}
