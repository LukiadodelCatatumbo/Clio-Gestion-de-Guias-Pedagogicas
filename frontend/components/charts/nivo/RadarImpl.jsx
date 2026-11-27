"use client";

import { ResponsiveRadar } from "@nivo/radar";

import {
  CHART_MOTION_CONFIG,
  CHART_SERIES,
  EMPTY_CHART_LIST,
  formatChartValue,
  seriesColor,
} from "../chartTokens";
import useChartTheme from "../useChartTheme";
import usePrefersReducedMotion from "../usePrefersReducedMotion";

/**
 * Implementación interna del radar. Solo se importa a través del wrapper
 * dinámico `RadarChart`. La leyenda se arma con `data` explícito porque el
 * componente de Nivo no acepta `dataFrom` como barras o líneas.
 */
export default function RadarImpl({
  data = EMPTY_CHART_LIST,
  keys = EMPTY_CHART_LIST,
  indexBy = "dimension",
  showLegend = true,
  fillOpacity = 0.18,
  enableDots = true,
  gridLevels = 4,
}) {
  const theme = useChartTheme();
  const prefersReducedMotion = usePrefersReducedMotion();
  const legendData = keys.map((key, index) => ({
    id: key,
    label: key,
    color: seriesColor(index),
  }));

  return (
    <ResponsiveRadar
      data={data}
      keys={keys}
      indexBy={indexBy}
      theme={theme}
      colors={CHART_SERIES}
      margin={{ top: 16, right: 24, bottom: showLegend ? 56 : 24, left: 24 }}
      maxValue="auto"
      gridShape="circular"
      gridLevels={gridLevels}
      gridLabelOffset={16}
      enableDots={enableDots}
      dotSize={8}
      dotColor={{ from: "color" }}
      dotBorderWidth={2}
      dotBorderColor={{ theme: "labels.text.fill" }}
      enableDotLabel={false}
      valueFormat={formatChartValue}
      fillOpacity={fillOpacity}
      blendMode="normal"
      borderWidth={2}
      borderColor={{ from: "color", modifiers: [["darker", 0.2]] }}
      animate={!prefersReducedMotion}
      motionConfig={CHART_MOTION_CONFIG}
      legends={
        showLegend
          ? [
              {
                data: legendData,
                anchor: "bottom",
                direction: "row",
                justify: false,
                translateY: 48,
                itemsSpacing: 12,
                itemWidth: 90,
                itemHeight: 16,
                itemTextColor: theme.text.fill,
                symbolSize: 10,
                symbolShape: "circle",
              },
            ]
          : []
      }
    />
  );
}
