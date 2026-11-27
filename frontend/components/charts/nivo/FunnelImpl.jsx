"use client";

import { ResponsiveFunnel } from "@nivo/funnel";

import {
  CHART_MOTION_CONFIG,
  CHART_SERIES,
  EMPTY_CHART_LIST,
  formatChartValue,
} from "../chartTokens";
import useChartTheme from "../useChartTheme";
import usePrefersReducedMotion from "../usePrefersReducedMotion";

/**
 * Implementación interna del embudo. Solo se importa a través del wrapper
 * dinámico `FunnelChart`. El orden de `data` manda: no se reordena.
 */
export default function FunnelImpl({
  data = EMPTY_CHART_LIST,
  direction = "vertical",
  interpolation = "smooth",
  spacing = 2,
  borderWidth = 4,
  enableLabel = true,
}) {
  const theme = useChartTheme();
  const prefersReducedMotion = usePrefersReducedMotion();

  return (
    <ResponsiveFunnel
      data={data}
      theme={theme}
      colors={CHART_SERIES}
      margin={{ top: 16, right: 24, bottom: 16, left: 24 }}
      direction={direction}
      interpolation={interpolation}
      spacing={spacing}
      shapeBlending={0.66}
      valueFormat={formatChartValue}
      fillOpacity={1}
      borderWidth={borderWidth}
      borderColor={{ from: "color", modifiers: [["darker", 0.6]] }}
      borderOpacity={0.66}
      enableLabel={enableLabel}
      labelColor={{ theme: "labels.text.fill" }}
      animate={!prefersReducedMotion}
      motionConfig={CHART_MOTION_CONFIG}
    />
  );
}
