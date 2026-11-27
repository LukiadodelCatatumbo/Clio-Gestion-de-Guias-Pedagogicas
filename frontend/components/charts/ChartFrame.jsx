"use client";

import { CHART_SOURCE_BADGES } from "./chartTokens";
import {
  resolvePlotHeight,
  resolvePlotLabel,
  resolveStateMessage,
} from "./chartFrameUtils";

/**
 * Cáscara única de toda gráfica del proyecto: título, subtítulo, badge de
 * procedencia del dato, altura fija y los cuatro estados posibles.
 *
 * Concentra aquí lo que antes se repetía en cada tarjeta ad-hoc: el badge de
 * procedencia evita que un dato de ejemplo se lea como real, y el `aria-label`
 * del área de dibujo más la tabla oculta (`dataTable`) cubren la accesibilidad
 * que el SVG de Nivo no aporta.
 *
 * @param {object} props
 * @param {string} props.title
 * @param {string} [props.subtitle]
 * @param {"remote" | "derived" | "seed" | "unavailable"} [props.source]
 * @param {string} [props.asOf] fecha de corte del dato
 * @param {keyof import("./chartTokens").CHART_HEIGHTS | number} [props.height]
 * @param {"ready" | "loading" | "empty" | "error"} [props.state]
 * @param {string} [props.emptyMessage]
 * @param {string} [props.errorMessage]
 * @param {string} [props.ariaLabel]
 * @param {React.ReactNode} [props.actions]
 * @param {boolean} [props.interactive] cuando el área de dibujo contiene controles
 *   (zoom, paneo) deja de exponerse como imagen y pasa a grupo etiquetado, para
 *   que los descendientes interactivos no queden ocultos al lector de pantalla.
 * @param {React.ReactNode} [props.dataTable] tabla accesible de valores
 * @param {React.ReactNode} [props.footer]
 * @param {React.ReactNode} [props.children] gráfica (área de dibujo)
 */
export default function ChartFrame({
  title,
  subtitle,
  source = "remote",
  asOf,
  height = "md",
  state = "ready",
  emptyMessage,
  errorMessage,
  ariaLabel,
  actions = null,
  interactive = false,
  dataTable = null,
  footer = null,
  className = "",
  children,
}) {
  const badge = CHART_SOURCE_BADGES[source] ?? CHART_SOURCE_BADGES.remote;
  const plotHeight = resolvePlotHeight(height);
  const plotLabel = resolvePlotLabel(title, subtitle, ariaLabel);
  const stateMessage = resolveStateMessage(state, emptyMessage, errorMessage);

  return (
    <figure
      className={`relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900 ${className}`}
    >
      <figcaption>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {subtitle}
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            {actions}
            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${badge.className}`}
              title={badge.description}
            >
              {badge.label}
            </span>
          </div>
        </div>
      </figcaption>

      <div className="mt-4" style={{ height: plotHeight }} data-chart-plot="">
        {state === "loading" ? (
          <div
            className="flex h-full w-full items-end gap-2"
            aria-hidden="true"
            data-testid="chart-skeleton"
          >
            {[62, 88, 45, 74, 56, 92].map((percentage) => (
              <div
                key={percentage}
                className="flex-1 animate-pulse rounded-t-md bg-slate-100 dark:bg-slate-800"
                style={{ height: `${percentage}%` }}
              />
            ))}
          </div>
        ) : stateMessage ? (
          <p
            role="status"
            className="flex h-full items-center justify-center rounded-xl border border-dashed border-slate-200 px-4 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400"
          >
            {stateMessage}
          </p>
        ) : (
          <div
            role={interactive ? "group" : "img"}
            aria-label={plotLabel}
            className="h-full w-full"
          >
            {children}
          </div>
        )}
      </div>

      {asOf ? (
        <p className="mt-2 text-[0.6875rem] text-slate-400 dark:text-slate-500">
          Corte: {asOf}
        </p>
      ) : null}

      {dataTable}

      {footer}
    </figure>
  );
}
