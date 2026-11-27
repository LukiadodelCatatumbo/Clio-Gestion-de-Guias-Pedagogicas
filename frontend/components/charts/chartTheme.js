/**
 * Tema de Nivo derivado de los tokens del proyecto.
 *
 * Nivo recibe colores ya resueltos (interpola escalas y escribe `fill`/`stroke`
 * en SVG), así que el tema no puede depender de `var(--token)` en runtime: se
 * construye una vez por modo desde `CHART_SURFACES`, que replica los valores
 * oficiales de `app/globals.css`.
 */

import { CHART_FONT_FAMILY, CHART_SURFACES } from "./chartTokens";

/**
 * Construye el objeto `theme` que consumen los componentes de Nivo.
 * @param {"light" | "dark"} mode
 * @returns {object}
 */
export function buildChartTheme(mode = "light") {
  const surface = CHART_SURFACES[mode] ?? CHART_SURFACES.light;

  return {
    background: "transparent",
    text: {
      fontSize: 12,
      fill: surface.text,
      fontFamily: CHART_FONT_FAMILY,
    },
    axis: {
      domain: {
        line: { stroke: surface.border, strokeWidth: 1 },
      },
      ticks: {
        line: { stroke: surface.border, strokeWidth: 1 },
        text: {
          fontSize: 11,
          fill: surface.mutedText,
          fontFamily: CHART_FONT_FAMILY,
        },
      },
      legend: {
        text: {
          fontSize: 12,
          fontWeight: 700,
          fill: surface.text,
          fontFamily: CHART_FONT_FAMILY,
        },
      },
    },
    grid: {
      line: { stroke: surface.grid, strokeWidth: 1 },
    },
    legends: {
      text: {
        fontSize: 11,
        fill: surface.mutedText,
        fontFamily: CHART_FONT_FAMILY,
      },
    },
    labels: {
      text: {
        fontSize: 11,
        fontWeight: 700,
        fill: surface.card,
        fontFamily: CHART_FONT_FAMILY,
      },
    },
    tooltip: {
      container: {
        background: surface.card,
        color: surface.text,
        fontSize: 12,
        fontFamily: CHART_FONT_FAMILY,
        borderRadius: "10px",
        border: `1px solid ${surface.border}`,
        boxShadow: surface.tooltipShadow,
        padding: "8px 10px",
      },
    },
    crosshair: {
      line: { stroke: surface.mutedText, strokeWidth: 1, strokeOpacity: 0.4 },
    },
    annotations: {
      text: {
        fontSize: 11,
        fill: surface.text,
        fontFamily: CHART_FONT_FAMILY,
      },
    },
  };
}

/** Temas precalculados: identidad estable entre renders. */
export const CHART_THEMES = {
  light: buildChartTheme("light"),
  dark: buildChartTheme("dark"),
};
