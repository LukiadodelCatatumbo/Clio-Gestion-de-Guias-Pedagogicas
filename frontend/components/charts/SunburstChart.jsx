"use client";

import dynamic from "next/dynamic";

import { EMPTY_CHART_LIST } from "./chartTokens";
import ChartDataTable from "./ChartDataTable";
import ChartFrame from "./ChartFrame";

const SunburstImpl = dynamic(() => import("./nivo/SunburstImpl"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
  ),
});

/**
 * ¿La jerarquía tiene al menos una hoja? El sunburst recibe un objeto raíz, no
 * una lista, así que `data.length` no aplica como en los demás wrappers.
 * @param {{ children?: unknown[] } | unknown} data
 * @returns {boolean}
 */
function hasHierarchyData(data) {
  return Boolean(data && Array.isArray(data.children) && data.children.length);
}

/**
 * Aplana las hojas de la jerarquía a filas de tabla, con la ruta completa como
 * `id` para que hojas homónimas en ramas distintas no colisionen.
 * @param {object} node
 * @param {string[]} [ancestors]
 * @returns {Array<{ id: string, label: string, value: number | undefined }>}
 */
function flattenLeaves(node, ancestors = EMPTY_CHART_LIST) {
  if (!node || typeof node !== "object" || Array.isArray(node)) {
    return EMPTY_CHART_LIST;
  }

  const children = Array.isArray(node.children) ? node.children : EMPTY_CHART_LIST;
  const label = node.label ?? node.id;
  const path = [...ancestors, label];

  if (!children.length) {
    if (label === undefined && node.value === undefined) return EMPTY_CHART_LIST;
    return [{ id: path.join(" / "), label, value: node.value }];
  }

  return children.flatMap((child) => flattenLeaves(child, path));
}

/**
 * Sunburst de composición jerárquica sobre Nivo. Comparte el shape del
 * treemap: `{ id, children: [{ id, value }] }` con `value` en las hojas.
 *
 * La tabla accesible aplana las hojas porque el SVG de Nivo no expone la
 * jerarquía navegable.
 */
export default function SunburstChart({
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
  const tableRows = rows ?? flattenLeaves(data);
  const resolvedState = state ?? (hasHierarchyData(data) ? "ready" : "empty");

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
      <SunburstImpl data={data} {...chartProps} />
    </ChartFrame>
  );
}
