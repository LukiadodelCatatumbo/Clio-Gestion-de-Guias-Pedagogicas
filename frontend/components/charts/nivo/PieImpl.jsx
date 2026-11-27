"use client";

import { ResponsivePie } from "@nivo/pie";

import {
  CHART_MOTION_CONFIG,
  CHART_SERIES,
  EMPTY_CHART_LIST,
  formatChartValue,
} from "../chartTokens";
import useChartTheme from "../useChartTheme";
import usePrefersReducedMotion from "../usePrefersReducedMotion";

/**
 * Implementación interna de dona. Solo se importa a través del wrapper
 * dinámico `DonutChart`. La composición con más de cinco categorías no debe
 * usar dona: se resuelve con barras agrupadas o treemap.
 */
export default function PieImpl({
  data = EMPTY_CHART_LIST,
  innerRadius = 0.62,
  showLegend = true,
  showSliceLabels = false,
}) {
  const theme = useChartTheme();
  const prefersReducedMotion = usePrefersReducedMotion();

  return (
    <ResponsivePie
      data={data}
      theme={theme}
      colors={CHART_SERIES}
      margin={
        showLegend
          ? { top: 16, right: 148, bottom: 16, left: 16 }
          : { top: 16, right: 16, bottom: 16, left: 16 }
      }
      innerRadius={innerRadius}
      padAngle={0.6}
      cornerRadius={3}
      borderWidth={1}
      borderColor={{ from: "color", modifiers: [["darker", 0.5]] }}
      activeOuterRadiusOffset={6}
      valueFormat={formatChartValue}
      enableArcLinkLabels={false}
      enableArcLabels={showSliceLabels}
      arcLabelsSkipAngle={14}
      animate={!prefersReducedMotion}
      motionConfig={CHART_MOTION_CONFIG}
      legends={
        showLegend
          ? [
              {
                anchor: "right",
                direction: "column",
                justify: false,
                translateX: 130,
                translateY: 0,
                itemsSpacing: 6,
                itemWidth: 110,
                itemHeight: 16,
                itemTextColor: theme.text.fill,
                symbolSize: 10,
                symbolShape: "circle",
                effects: [{ on: "hover", style: { itemTextColor: theme.text.fill } }],
              },
            ]
          : []
      }
    />
  );
}
