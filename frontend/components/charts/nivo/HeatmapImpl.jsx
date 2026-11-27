"use client";

import { ResponsiveHeatMap } from "@nivo/heatmap";

import {
  CHART_MOTION_CONFIG,
  CHART_SEQUENTIAL,
  EMPTY_CHART_LIST,
  formatChartValue,
} from "../chartTokens";
import useChartTheme from "../useChartTheme";
import usePrefersReducedMotion from "../usePrefersReducedMotion";

/**
 * Máximo real de la matriz, para que la escala secuencial no recorte valores.
 * @param {Array<{ id: string, data: Array<{ x: string, y: number | null }> }>} data
 * @returns {number}
 */
function maxHeatmapValue(data) {
  const values = data.flatMap((row) =>
    (row.data ?? [])
      .map((cell) => cell.y)
      .filter((value) => typeof value === "number" && Number.isFinite(value)),
  );

  if (!values.length) return 1;
  return Math.max(...values);
}

/**
 * Implementación interna del heatmap. Solo se importa a través del wrapper
 * dinámico `HeatmapChart`. La escala usa `CHART_SEQUENTIAL`, nunca el esquema
 * `greens` de Nivo.
 */
export default function HeatmapImpl({
  data = EMPTY_CHART_LIST,
  axisBottomLegend,
  axisLeftLegend,
  showCellBorder = true,
}) {
  const theme = useChartTheme();
  const prefersReducedMotion = usePrefersReducedMotion();
  const maxValue = maxHeatmapValue(data);

  return (
    <ResponsiveHeatMap
      data={data}
      theme={theme}
      colors={{ type: "sequential", colors: CHART_SEQUENTIAL, minValue: 0, maxValue }}
      margin={{ top: 16, right: 24, bottom: 44, left: 96 }}
      valueFormat={formatChartValue}
      axisTop={null}
      axisRight={null}
      axisBottom={{ tickSize: 0, tickPadding: 8, legend: axisBottomLegend, legendPosition: "middle", legendOffset: 32 }}
      axisLeft={{ tickSize: 0, tickPadding: 8, legend: axisLeftLegend, legendPosition: "middle", legendOffset: -84 }}
      borderWidth={showCellBorder ? 1 : 0}
      borderColor={theme.grid.line.stroke}
      enableLabels
      labelTextColor={{ from: "color", modifiers: [["darker", 2.4]] }}
      animate={!prefersReducedMotion}
      motionConfig={CHART_MOTION_CONFIG}
    />
  );
}
