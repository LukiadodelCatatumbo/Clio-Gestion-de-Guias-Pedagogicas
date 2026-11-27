"use client";

import { ResponsiveTreeMap } from "@nivo/treemap";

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
 * Implementación interna del treemap. Solo se importa a través del wrapper
 * dinámico `TreeMapChart`. El color se deriva de la rama (segundo componente
 * del path) para que cada categoría de primer nivel tenga un color estable.
 */
export default function TreeMapImpl({
  data = EMPTY_HIERARCHY,
  identity = "id",
  value = "value",
  enableLabel = true,
  enableParentLabel = true,
  innerPadding = 2,
  outerPadding = 2,
}) {
  const theme = useChartTheme();
  const prefersReducedMotion = usePrefersReducedMotion();

  return (
    <ResponsiveTreeMap
      data={data}
      identity={identity}
      value={value}
      theme={theme}
      colors={CHART_SERIES}
      colorBy={(node) => node.pathComponents?.[1] ?? node.id}
      margin={{ top: 2, right: 2, bottom: 2, left: 2 }}
      tile="squarify"
      innerPadding={innerPadding}
      outerPadding={outerPadding}
      nodeOpacity={1}
      borderWidth={1}
      borderColor={{ from: "color", modifiers: [["darker", 0.4]] }}
      enableLabel={enableLabel}
      labelSkipSize={12}
      labelTextColor={{ from: "color", modifiers: [["darker", 2.4]] }}
      enableParentLabel={enableParentLabel}
      parentLabelTextColor={{ from: "color", modifiers: [["darker", 2.4]] }}
      valueFormat={formatChartValue}
      animate={!prefersReducedMotion}
      motionConfig={CHART_MOTION_CONFIG}
    />
  );
}
