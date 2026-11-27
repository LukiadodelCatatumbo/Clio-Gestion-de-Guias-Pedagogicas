"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";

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
 * Ranking horizontal: barras ordenadas de mayor a menor sobre un único valor.
 *
 * Es el reemplazo correcto para "top N entidades". No usar dona para rankings:
 * el orden es la información y una dona lo destruye.
 */
export default function RankingBarChart({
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
  indexBy = "label",
  valueKey = "value",
  limit,
  ...chartProps
}) {
  const sortedData = useMemo(() => {
    const ordered = [...data].sort(
      (a, b) => (b[valueKey] ?? 0) - (a[valueKey] ?? 0),
    );
    return typeof limit === "number" ? ordered.slice(0, limit) : ordered;
  }, [data, valueKey, limit]);

  const tableRows =
    rows ??
    sortedData.map((row, position) => ({
      ...row,
      id: row.id ?? `${row[indexBy]}-${position}`,
    }));
  const resolvedState = state ?? (sortedData.length ? "ready" : "empty");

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
      <BarImpl
        data={sortedData}
        indexBy={indexBy}
        keys={[valueKey]}
        layout="horizontal"
        enableGridX
        enableGridY={false}
        {...chartProps}
      />
    </ChartFrame>
  );
}
