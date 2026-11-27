"use client";

import { ResponsiveBar } from "@nivo/bar";

import {
  CHART_MOTION_CONFIG,
  CHART_SERIES,
  EMPTY_CHART_LIST,
  formatChartValue,
} from "../chartTokens";
import useChartTheme from "../useChartTheme";
import usePrefersReducedMotion from "../usePrefersReducedMotion";

/**
 * Implementación interna de barras. Solo se importa a través de un wrapper
 * dinámico (`BarChart`, `RankingBarChart`), nunca directamente desde una vista.
 */
export default function BarImpl({
  data = EMPTY_CHART_LIST,
  indexBy = "label",
  keys = EMPTY_CHART_LIST,
  layout = "vertical",
  groupMode = "grouped",
  showLegend = false,
  axisBottomLegend,
  axisLeftLegend,
  enableGridX = false,
  enableGridY = true,
  margin,
}) {
  const theme = useChartTheme();
  const prefersReducedMotion = usePrefersReducedMotion();
  const isHorizontal = layout === "horizontal";

  return (
    <ResponsiveBar
      data={data}
      keys={keys}
      indexBy={indexBy}
      theme={theme}
      colors={CHART_SERIES}
      layout={layout}
      groupMode={groupMode}
      margin={
        margin ?? {
          top: 16,
          right: 24,
          bottom: isHorizontal ? 44 : 56,
          left: isHorizontal ? 132 : 56,
        }
      }
      padding={0.3}
      valueScale={{ type: "linear" }}
      indexScale={{ type: "band", round: true }}
      valueFormat={formatChartValue}
      enableGridX={enableGridX}
      enableGridY={enableGridY}
      axisBottom={
        isHorizontal
          ? { tickSize: 0, tickPadding: 8, legend: axisBottomLegend, legendPosition: "middle", legendOffset: 36 }
          : { tickSize: 0, tickPadding: 8, legend: axisBottomLegend, legendPosition: "middle", legendOffset: 44 }
      }
      axisLeft={
        isHorizontal
          ? { tickSize: 0, tickPadding: 8, legend: axisLeftLegend, legendPosition: "middle", legendOffset: -116 }
          : { tickSize: 0, tickPadding: 8, legend: axisLeftLegend, legendPosition: "middle", legendOffset: -48 }
      }
      animate={!prefersReducedMotion}
      motionConfig={CHART_MOTION_CONFIG}
      labelSkipWidth={44}
      labelSkipHeight={16}
      isFocusable={false}
      legends={
        showLegend
          ? [
              {
                dataFrom: "keys",
                anchor: "bottom",
                direction: "row",
                translateY: 48,
                itemWidth: 100,
                itemHeight: 16,
                symbolSize: 10,
                symbolShape: "square",
              },
            ]
          : []
      }
    />
  );
}
