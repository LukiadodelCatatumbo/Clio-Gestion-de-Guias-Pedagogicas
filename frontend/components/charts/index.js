/**
 * Capa única de visualización del proyecto.
 *
 * Reglas de uso (ver `docs/CHARTS.md`):
 * - Toda gráfica se monta dentro de `ChartFrame`, nunca en un `div` propio.
 * - Los wrappers (`BarChart`, `RankingBarChart`, `LineChart`, `DonutChart`,
 *   `HeatmapChart`, `TreeMapChart`, `CirclePackingChart`, `SunburstChart`,
 *   `WaffleChart`, `FunnelChart`, `RadarChart`, `BulletChart`, `NetworkChart`)
 *   cargan Nivo con `next/dynamic` y `ssr: false`.
 * - `ChartFrame` es el marco; `ChartZoom` (paneo + zoom) envuelve al gráfico
 *   solo cuando la interacción aporta (`NetworkChart` lo hace por defecto).
 * - Toda key informativa usa `KpiTile`/`KpiGrid`; nunca un stat-card ad-hoc.
 */

export {
  CHART_EMPTY_VALUE,
  CHART_FONT_FAMILY,
  CHART_HEIGHTS,
  CHART_MOTION_CONFIG,
  CHART_SEQUENTIAL,
  CHART_SERIES,
  CHART_SOURCE_BADGES,
  CHART_SURFACES,
  EMPTY_CHART_LIST,
  formatChartValue,
  hasChartValue,
  seriesColor,
} from "./chartTokens";
export { buildChartTheme, CHART_THEMES } from "./chartTheme";
export { default as useChartTheme } from "./useChartTheme";
export { default as usePrefersReducedMotion } from "./usePrefersReducedMotion";
export { default as ChartDataTable } from "./ChartDataTable";
export { default as ChartFrame } from "./ChartFrame";
export { default as ChartZoom } from "./ChartZoom";
export { default as KpiTile } from "./KpiTile";
export { default as KpiGrid } from "./KpiGrid";
export { default as BarChart } from "./BarChart";
export { default as RankingBarChart } from "./RankingBarChart";
export { default as LineChart } from "./LineChart";
export { default as DonutChart } from "./DonutChart";
export { default as HeatmapChart } from "./HeatmapChart";
export { default as TreeMapChart } from "./TreeMapChart";
export { default as CirclePackingChart } from "./CirclePackingChart";
export { default as SunburstChart } from "./SunburstChart";
export { default as WaffleChart } from "./WaffleChart";
export { default as FunnelChart } from "./FunnelChart";
export { default as RadarChart } from "./RadarChart";
export { default as BulletChart } from "./BulletChart";
export { default as NetworkChart } from "./NetworkChart";
