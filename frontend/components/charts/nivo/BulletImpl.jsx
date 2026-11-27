"use client";

import { ResponsiveBullet } from "@nivo/bullet";

import {
  CHART_MOTION_CONFIG,
  CHART_SEQUENTIAL,
  CHART_SERIES,
  EMPTY_CHART_LIST,
} from "../chartTokens";
import useChartTheme from "../useChartTheme";
import usePrefersReducedMotion from "../usePrefersReducedMotion";

/**
 * Implementación interna del bullet chart. Solo se importa a través del
 * wrapper dinámico `BulletChart`.
 *
 * Nivo 0.99 no expone `valueFormat` ni `isFocusable` en este paquete, así que
 * los valores del eje quedan con el formateo del propio Nivo.
 */
export default function BulletImpl({
  data = EMPTY_CHART_LIST,
  layout = "horizontal",
  titlePosition = "before",
  titleAlign = "middle",
  spacing = 32,
}) {
  const theme = useChartTheme();
  const prefersReducedMotion = usePrefersReducedMotion();

  return (
    <ResponsiveBullet
      data={data}
      theme={theme}
      layout={layout}
      margin={{ top: 24, right: 24, bottom: 32, left: 16 }}
      spacing={spacing}
      titlePosition={titlePosition}
      titleAlign={titleAlign}
      rangeColors={CHART_SEQUENTIAL}
      rangeBorderWidth={0}
      measureColors={[CHART_SERIES[0]]}
      measureBorderWidth={0}
      markerColors={[CHART_SERIES[5]]}
      animate={!prefersReducedMotion}
      motionConfig={CHART_MOTION_CONFIG}
    />
  );
}
