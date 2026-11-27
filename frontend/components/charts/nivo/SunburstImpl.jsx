"use client";

import { ResponsiveSunburst } from "@nivo/sunburst";

import {
  CHART_MOTION_CONFIG,
  CHART_SERIES,
  EMPTY_CHART_LIST,
  formatChartValue,
} from "../chartTokens";
import useChartTheme from "../useChartTheme";
import usePrefersReducedMotion from "../usePrefersReducedMotion";

/**
 * Raíz vacía con el shape que exige el paquete. `EMPTY_CHART_LIST` se reutiliza
 * como `children` para no crear una identidad nueva en cada render.
 */
const EMPTY_HIERARCHY = { id: "root", children: EMPTY_CHART_LIST };

/**
 * Implementación interna del sunburst. Solo se importa a través del wrapper
 * dinámico `SunburstChart`.
 */
export default function SunburstImpl({
  data = EMPTY_HIERARCHY,
  id = "id",
  value = "value",
  enableArcLabels = true,
  cornerRadius = 2,
}) {
  const theme = useChartTheme();
  const prefersReducedMotion = usePrefersReducedMotion();

  return (
    <ResponsiveSunburst
      data={data}
      id={id}
      value={value}
      theme={theme}
      colors={CHART_SERIES}
      colorBy="id"
      inheritColorFromParent={false}
      margin={{ top: 2, right: 2, bottom: 2, left: 2 }}
      cornerRadius={cornerRadius}
      borderWidth={1}
      borderColor={{ from: "color", modifiers: [["darker", 0.4]] }}
      enableArcLabels={enableArcLabels}
      arcLabelsSkipAngle={12}
      arcLabelsTextColor={{ from: "color", modifiers: [["darker", 2.4]] }}
      valueFormat={formatChartValue}
      animate={!prefersReducedMotion}
      motionConfig={CHART_MOTION_CONFIG}
    />
  );
}
