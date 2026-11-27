import { CHART_HEIGHTS } from "./chartTokens";

/** Textos de los estados sin datos: el llamador puede sobrescribirlos por prop. */
const STATE_COPY = {
  loading: "Cargando información…",
  empty: "Todavía no hay datos para mostrar en este gráfico.",
  error: "No se pudo cargar la información de este gráfico.",
};

/**
 * Altura en px del área de dibujo: un número se usa tal cual y un token de
 * `CHART_HEIGHTS` se resuelve contra la tabla (con `md` como respaldo).
 * @param {keyof typeof CHART_HEIGHTS | number} height
 * @returns {number}
 */
export function resolvePlotHeight(height) {
  return typeof height === "number" ? height : (CHART_HEIGHTS[height] ?? CHART_HEIGHTS.md);
}

/**
 * Etiqueta accesible del área de dibujo: el `ariaLabel` explícito manda; si no
 * hay, el título alcanza y el subtítulo lo acompaña.
 * @param {string} title
 * @param {string} [subtitle]
 * @param {string} [ariaLabel]
 * @returns {string}
 */
export function resolvePlotLabel(title, subtitle, ariaLabel) {
  return ariaLabel || (subtitle ? `${title}: ${subtitle}` : title);
}

/**
 * Mensaje de los estados sin gráfico. Solo `empty` y `error` lo tienen: en
 * `ready` el área de dibujo muestra la gráfica y en `loading` el esqueleto.
 * @param {"ready" | "loading" | "empty" | "error"} state
 * @param {string} [emptyMessage]
 * @param {string} [errorMessage]
 * @returns {string | null}
 */
export function resolveStateMessage(state, emptyMessage, errorMessage) {
  if (state === "error") return errorMessage || STATE_COPY.error;
  if (state === "empty") return emptyMessage || STATE_COPY.empty;
  return null;
}
