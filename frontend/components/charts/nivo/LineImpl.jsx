"use client";

import { ResponsiveLine } from "@nivo/line";

import {
  CHART_MOTION_CONFIG,
  CHART_SERIES,
  EMPTY_CHART_LIST,
  formatChartValue,
} from "../chartTokens";
import useChartTheme from "../useChartTheme";
import usePrefersReducedMotion from "../usePrefersReducedMotion";

/**
 * Implementación interna de líneas. Solo se importa a través del wrapper
 * dinámico `LineChart`.
 */
export default function LineImpl({
  data = EMPTY_CHART_LIST,
  area = false,
  showLegend = false,
  axisBottomLegend,
  axisLeftLegend,
  curved = true,
}) {
  const theme = useChartTheme();
  const prefersReducedMotion = usePrefersReducedMotion();

  return (
    <ResponsiveLine
      data={data}
      theme={theme}
      colors={CHART_SERIES}
      margin={{ top: 16, right: 24, bottom: 56, left: 56 }}
      xScale={{ type: "point" }}
      yScale={{ type: "linear", min: 0, max: "auto", stacked: false, reverse: false }}
      curve={curved ? "monotoneX" : "linear"}
      enableArea={area}
      areaOpacity={0.12}
      enableGridX={false}
      enableGridY
      axisBottom={{ tickSize: 0, tickPadding: 8, legend: axisBottomLegend, legendPosition: "middle", legendOffset: 40 }}
      axisLeft={{ tickSize: 0, tickPadding: 8, legend: axisLeftLegend, legendPosition: "middle", legendOffset: -44 }}
      yFormat={formatChartValue}
      pointSize={8}
      pointBorderWidth={2}
      pointBorderColor={{ from: "serieColor" }}
      useMesh
      animate={!prefersReducedMotion}
      motionConfig={CHART_MOTION_CONFIG}
      isFocusable={false}
      legends={
        showLegend
          ? [
              {
                dataFrom: "series",
                anchor: "bottom",
                direction: "row",
                translateY: 48,
                itemWidth: 100,
                itemHeight: 16,
                symbolSize: 10,
                symbolShape: "circle",
              },
            ]
          : []
      }
    />
  );
}
