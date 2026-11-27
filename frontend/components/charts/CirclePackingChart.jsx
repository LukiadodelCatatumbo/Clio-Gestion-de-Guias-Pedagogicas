"use client";

import dynamic from "next/dynamic";

import { EMPTY_CHART_LIST } from "./chartTokens";
import ChartDataTable from "./ChartDataTable";
import ChartFrame from "./ChartFrame";

const CirclePackingImpl = dynamic(() => import("./nivo/CirclePackingImpl"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
  ),
});

/**
 * ¿La jerarquía tiene al menos una hoja? El circle packing recibe un objeto
 * raíz, no una lista, así que `data.length` no aplica como en los demás
 * wrappers.
 * @param {{ children?: unknown[] } | unknown} data
 * @returns {boolean}
 */
function hasHierarchyData(data) {
  return Boolean(data && Array.isArray(data.children) && data.children.length);
}

/**
 * Aplana las hojas de la jerarquía a filas de tabla. El `id` de cada fila es
 * la ruta completa: dos ramas pueden repetir el nombre de una hoja y la key
 * debe seguir siendo única (nunca se usa el índice).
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
 * Circle packing de composición jerárquica sobre Nivo. `data` usa el shape del
 * paquete: `{ id, children: [{ id, value }] }`, con el valor numérico en las
 * hojas. La tabla accesible se arma aplanando esas hojas.
 */
export default function CirclePackingChart({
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
      <CirclePackingImpl data={data} {...chartProps} />
    </ChartFrame>
  );
}
