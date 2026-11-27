"use client";

import { useCallback, useMemo, useState } from "react";

import { ResponsiveNetwork } from "@nivo/network";

import {
  CHART_MOTION_CONFIG,
  CHART_SERIES,
  EMPTY_CHART_LIST,
} from "../chartTokens";
import useChartTheme from "../useChartTheme";
import usePrefersReducedMotion from "../usePrefersReducedMotion";
import { findClosestNode, svgPointFromClient } from "./networkGeometry";

/** Área útil del grafo: 8px de margen deja casi todo el viewport al force layout. */
const NETWORK_MARGIN = { top: 8, right: 8, bottom: 8, left: 8 };

/**
 * Radio de captura del hover, en px del SVG. El nodo dibujado mide 4–12px de
 * diámetro: sin margen habría que apuntar al píxel exacto. Con 18px el puntero
 * ya elige el nodo al pasar cerca, y el más cercano decide cuál.
 */
const NODE_HIT_RADIUS = 18;

/** Radio de dibujo por defecto cuando el nodo no declara `size`. */
const DEFAULT_NODE_SIZE = 8;

/** Proporción en que crece el radio del nodo bajo el puntero (25% del tamaño). */
const ACTIVE_NODE_GROWTH_RATIO = 0.25;

/** Crecimiento mínimo del nodo activo, para que un centro de 4px siga notándose. */
const ACTIVE_NODE_GROWTH_MIN = 1;

/** Separación entre el borde inferior del nodo y su etiqueta, en px. */
const LABEL_GAP = 2;

/** Distancia por defecto entre dos nodos enlazados, en px. */
const DEFAULT_LINK_DISTANCE = 45;

/** Opacidad de los enlaces: el grafo debe leerse por los nodos, no por las líneas. */
const LINK_OPACITY = 0.25;

/**
 * Radio mínimo para rotular un nodo. Con los tamaños compactos (regional 12,
 * municipio 8, centro 4) el umbral deja fuera solo a los centros: 15 etiquetas
 * de centro se encimarían entre sí y con las de su municipio.
 */
const LABEL_MIN_SIZE = 8;

/**
 * Radio activo (bajo el puntero) de un nodo: proporcional a su tamaño base.
 * @param {number} size
 * @returns {number}
 */
function activeNodeRadius(size) {
  return size + Math.max(ACTIVE_NODE_GROWTH_MIN, Math.round(size * ACTIVE_NODE_GROWTH_RATIO));
}

/**
 * Tooltip de nodo: el `id` del grafo puede venir desambiguado (dos centros con
 * el mismo nombre), así que se muestra la etiqueta legible. El dato sale del
 * `node` que trae el callback de hover, nunca de un índice de la simulación:
 * el orden de los nodos cambia con las fuerzas y un índice mostraría otro.
 * @param {{ node: { id: string, data?: { label?: string } } }} props
 */
function NetworkNodeTooltip({ node }) {
  return (
    <div
      role="tooltip"
      className="text-xs font-semibold text-slate-800 dark:text-slate-100"
    >
      {node.data?.label ?? node.id}
    </div>
  );
}

/**
 * Capa de etiquetas del grafo.
 *
 * `@nivo/network` no dibuja texto sobre los nodos: no existe `labelSkipRadius`
 * ni un equivalente, así que la capa se agrega con `layers`. Un nodo se rotula
 * solo si su dato trae `label` y su radio alcanza `LABEL_MIN_SIZE`; los centros
 * de la red (radio 4) quedan sin nombre para que 15 etiquetas no se encimen (su
 * nombre queda en el tooltip y en la tabla accesible). La etiqueta cuelga por
 * debajo del nodo, separada por `LABEL_GAP`, así que nunca lo tapa. Las
 * posiciones son las definitivas de la simulación: la entrada de los nodos
 * anima escala y opacidad, nunca la posición, así que la etiqueta no se
 * desalinea.
 *
 * @param {{ nodes?: Array<{ id: string, x: number, y: number, size: number, data?: { label?: string } }> }} props
 */
function NetworkLabels({ nodes }) {
  return (
    <g aria-hidden="true">
      {(nodes ?? EMPTY_CHART_LIST).map((node) => {
        const label = node.data?.label;
        if (!label || node.size < LABEL_MIN_SIZE) return null;
        return (
          <text
            key={node.id}
            x={node.x}
            y={node.y + node.size / 2 + LABEL_GAP}
            textAnchor="middle"
            dominantBaseline="hanging"
            className="fill-slate-700 text-[0.625rem] font-semibold dark:fill-slate-200"
          >
            {label}
          </text>
        );
      })}
    </g>
  );
}

/** Capas base del grafo. La superficie de hover se agrega al final (arriba). */
const NETWORK_LAYERS = ["links", "nodes", NetworkLabels];

/**
 * Superficie de hover del grafo.
 *
 * Un rect transparente que cubre todo el área de dibujo y va por encima de
 * nodos y etiquetas: cada `mousemove` busca el nodo más cercano al puntero y lo
 * reporta. Así el área de captura es generosa (18px) sin depender del círculo
 * pintado, y un centro de radio 2 ya no obliga a apuntar al píxel exacto.
 *
 * Es una capa de Nivo, así que recibe los nodos con sus posiciones definitivas y
 * `setActiveNodeIds`, que da el mismo feedback de agrandado que el hover nativo.
 *
 * @param {{ nodes?: Array<object>, setActiveNodeIds?: (ids: string[]) => void, onHover: (node: object | null) => void }} props
 */
function NetworkHoverSurface({ nodes, setActiveNodeIds, onHover }) {
  const graphNodes = nodes ?? EMPTY_CHART_LIST;

  const handleMouseMove = (event) => {
    const surface = event.currentTarget;
    const svg = surface.ownerSVGElement;
    const rect = surface.getBoundingClientRect();
    const point = svgPointFromClient(
      rect,
      {
        width: Number(svg?.getAttribute("width")) || rect.width,
        height: Number(svg?.getAttribute("height")) || rect.height,
      },
      event.clientX,
      event.clientY,
    );
    const closest = point
      ? findClosestNode(graphNodes, point.x, point.y, NODE_HIT_RADIUS)
      : null;

    onHover(closest);
    setActiveNodeIds?.(closest ? [closest.id] : EMPTY_CHART_LIST);
  };

  const handleMouseLeave = () => {
    onHover(null);
    setActiveNodeIds?.(EMPTY_CHART_LIST);
  };

  return (
    <rect
      aria-hidden="true"
      data-testid="network-hover-surface"
      x={0}
      y={0}
      width="100%"
      height="100%"
      fill="transparent"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    />
  );
}

/**
 * Implementación interna del grafo dirigido por fuerzas. Solo se importa a
 * través del wrapper dinámico `NetworkChart`.
 *
 * Recibe el grafo ya armado (`nodes` + `links`): el impl no conoce la jerarquía
 * regional → municipio → centro. Cada nodo aporta `label`, `size` y `color`;
 * cada enlace aporta su `distance`.
 *
 * `inactiveNodeSize` se fija al tamaño real del nodo a propósito: sin esa prop,
 * `@nivo/network` usa su default de 8 y, al activar cualquier nodo, redibuja el
 * resto con diámetro 8 (un centro de 4 pasa de radio 2 a 4) aunque su dato no
 * cambie. Como el círculo dibujado es también el área de hit, los centros se
 * solapan y el hover se va a un vecino, con el tooltip nombrando otro nodo.
 */
export default function NetworkImpl({
  nodes = EMPTY_CHART_LIST,
  links = EMPTY_CHART_LIST,
}) {
  const theme = useChartTheme();
  const prefersReducedMotion = usePrefersReducedMotion();
  const [hoveredNode, setHoveredNode] = useState(null);

  /**
   * `@nivo/network` recibe el grafo como un único objeto `data`. El memo evita
   * una identidad nueva en cada render.
   */
  const data = useMemo(() => ({ nodes, links }), [nodes, links]);

  /**
   * Solo se guarda el nodo cuando cambia: el `mousemove` de la capa dispara en
   * cada píxel y re-renderizar por un nodo que ya está en el tooltip sobra.
   */
  const handleHover = useCallback((node) => {
    setHoveredNode((current) => (current?.id === node?.id ? current : node));
  }, []);

  const hoverLayer = useCallback(
    (layerProps) => <NetworkHoverSurface {...layerProps} onHover={handleHover} />,
    [handleHover],
  );

  const layers = useMemo(() => [...NETWORK_LAYERS, hoverLayer], [hoverLayer]);

  /**
   * El tooltip se ancla a la posición del nodo (misma unidad que el SVG) y no al
   * puntero: al mover el mouse dentro del radio de captura sigue señalando el
   * mismo nodo y no tiembla. Usa `NetworkNodeTooltip`, la única fuente de
   * contenido del tooltip (la capa nativa de Nivo muestra el mismo componente).
   */
  const tooltipStyle = hoveredNode
    ? {
        left: NETWORK_MARGIN.left + hoveredNode.x,
        top: NETWORK_MARGIN.top + hoveredNode.y - LABEL_GAP,
      }
    : null;

  return (
    <div className="relative h-full w-full">
      <ResponsiveNetwork
        data={data}
        theme={theme}
        margin={NETWORK_MARGIN}
        layers={layers}
        linkDistance={(link) => link.distance ?? DEFAULT_LINK_DISTANCE}
        linkThickness={1}
        linkColor={{ from: "source.color", modifiers: [["opacity", LINK_OPACITY]] }}
        nodeTooltip={NetworkNodeTooltip}
        nodeColor={(node) => node.color ?? CHART_SERIES[0]}
        nodeSize={(node) => node.size ?? DEFAULT_NODE_SIZE}
        activeNodeSize={(node) => activeNodeRadius(node.size ?? DEFAULT_NODE_SIZE)}
        inactiveNodeSize={(node) => node.size ?? DEFAULT_NODE_SIZE}
        repulsivity={30}
        distanceMax={120}
        iterations={140}
        centeringStrength={0.9}
        animate={!prefersReducedMotion}
        motionConfig={CHART_MOTION_CONFIG}
      />

      {hoveredNode ? (
        <div
          className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full rounded-md bg-white px-2 py-1 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700"
          style={tooltipStyle}
        >
          <NetworkNodeTooltip node={hoveredNode} />
        </div>
      ) : null}
    </div>
  );
}
