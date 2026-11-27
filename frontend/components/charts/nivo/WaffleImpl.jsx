"use client";

import { ResponsiveWaffle } from "@nivo/waffle";

import {
  CHART_MOTION_CONFIG,
  CHART_SERIES,
  EMPTY_CHART_LIST,
  formatChartValue,
} from "../chartTokens";
import useChartTheme from "../useChartTheme";
import usePrefersReducedMotion from "../usePrefersReducedMotion";

/**
 * Grid cuadrado que cubre el total. Se puede forzar con `gridRows` y
 * `gridColumns`; el wrapper usa `rows`/`columns` para la tabla accesible, por
 * eso la grilla del dibujo lleva prefijo.
 * @param {number} total
 * @param {number} [gridRows]
 * @param {number} [gridColumns]
 * @returns {{ rows: number, columns: number }}
 */
function resolveGrid(total, gridRows, gridColumns) {
  const safeTotal = Math.max(1, Math.ceil(total));
  const columns = gridColumns ?? Math.ceil(Math.sqrt(safeTotal));
  const rows = gridRows ?? Math.ceil(safeTotal / columns);
  return { rows, columns };
}

/**
 * Implementación interna del waffle. Solo se importa a través del wrapper
 * dinámico `WaffleChart`.
 */
export default function WaffleImpl({
  data = EMPTY_CHART_LIST,
  gridRows,
  gridColumns,
  fillDirection = "top",
  padding = 1,
}) {
  const theme = useChartTheme();
  const prefersReducedMotion = usePrefersReducedMotion();
  const total = data.reduce(
    (sum, item) => sum + (Number(item.value) || 0),
    0,
  );
  const { rows, columns } = resolveGrid(total, gridRows, gridColumns);

  return (
    <ResponsiveWaffle
      data={data}
      total={total}
      rows={rows}
      columns={columns}
      theme={theme}
      colors={CHART_SERIES}
      margin={{ top: 8, right: 8, bottom: 8, left: 8 }}
      padding={padding}
      valueFormat={formatChartValue}
      fillDirection={fillDirection}
      emptyColor={theme.grid.line.stroke}
      emptyOpacity={0.35}
      borderWidth={0}
      animate={!prefersReducedMotion}
      motionConfig={CHART_MOTION_CONFIG}
    />
  );
}
