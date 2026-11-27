"use client";

import dynamic from "next/dynamic";

import { EMPTY_CHART_LIST } from "./chartTokens";
import ChartDataTable from "./ChartDataTable";
import ChartFrame from "./ChartFrame";
import ChartZoom from "./ChartZoom";

const NetworkImpl = dynamic(() => import("./nivo/NetworkImpl"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
  ),
});

/**
 * Aplana el grafo a filas de tabla: una fila por nodo hoja (el centro de
 * formación) con el nombre de su municipio, que es el nodo del que cuelga.
 * El `id` de la fila es el del nodo, que ya es único en el grafo (dos centros
 * pueden llamarse igual en municipios distintos).
 * @param {Array<{ id: string, label?: string }>} nodes
 * @param {Array<{ source: string, target: string }>} links
 * @returns {Array<{ id: string, label: string, municipality: string | undefined }>}
 */
function flattenLeaves(nodes, links) {
  const parentOf = new Map();
  const parents = new Set();

  for (const link of links) {
    if (!link || link.source === undefined || link.target === undefined) continue;
    parents.add(link.source);
    if (!parentOf.has(link.target)) parentOf.set(link.target, link.source);
  }

  const labelById = new Map(nodes.map((node) => [node.id, node.label ?? node.id]));

  return nodes
    .filter((node) => !parents.has(node.id))
    .map((node) => ({
      id: node.id,
      label: node.label ?? node.id,
      municipality: labelById.get(parentOf.get(node.id)),
    }));
}

/**
 * Grafo dirigido por fuerzas sobre Nivo. El grafo llega ya armado: `nodes` con
 * `{ id, label?, size?, color? }` y `links` con `{ source, target, distance? }`.
 * La tabla accesible publica una fila por centro con su municipio.
 *
 * Con `zoomable` (por defecto) el área de dibujo se envuelve en `ChartZoom`: un
 * grafo de fuerzas vuelve a dibujarse con posiciones nuevas en cada tamaño, así
 * que acercar y desplazar es la única forma de leer los centros cuando varios
 * municipios comparten la misma zona. El resto del contrato (marco, estados,
 * tabla accesible) no cambia.
 */
export default function NetworkChart({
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
  nodes = EMPTY_CHART_LIST,
  links = EMPTY_CHART_LIST,
  zoomable = true,
}) {
  const tableRows = rows ?? flattenLeaves(nodes, links);
  const resolvedState = state ?? (nodes.length ? "ready" : "empty");
  const plot = <NetworkImpl nodes={nodes} links={links} />;

  return (
    <ChartFrame
      interactive={zoomable}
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
      {zoomable ? <ChartZoom>{plot}</ChartZoom> : plot}
    </ChartFrame>
  );
}
