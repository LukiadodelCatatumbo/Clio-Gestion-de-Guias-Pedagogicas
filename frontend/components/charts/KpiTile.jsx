"use client";

import {
  CHART_SOURCE_BADGES,
  formatChartValue,
  hasChartValue,
} from "./chartTokens";

const TONE_CLASSES = {
  brand:
    "bg-[#39A900]/10 text-[#2D8500] dark:bg-[#39A900]/15 dark:text-[#86EFAC]",
  info: "bg-[#2563EB]/10 text-[#1D4ED8] dark:bg-[#2563EB]/15 dark:text-[#93C5FD]",
  warning:
    "bg-[#D97706]/10 text-[#B45309] dark:bg-[#D97706]/15 dark:text-[#FCD34D]",
  danger:
    "bg-[#DC2626]/10 text-[#B91C1C] dark:bg-[#DC2626]/15 dark:text-[#FCA5A5]",
  neutral:
    "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};

/**
 * Key informativa unificada: reemplaza las implementaciones duplicadas de
 * "stat card" de los módulos analíticos.
 *
 * Una sola tarjeta para todos los casos, con la procedencia del dato explícita:
 * si `availability` es `seed` se rotula "Datos de ejemplo" y si es
 * `unavailable` el valor se muestra como `—` sin importar lo que llegue.
 *
 * @param {object} props
 * @param {string} props.label
 * @param {string | number | null} [props.value]
 * @param {string} [props.unit]
 * @param {string} [props.hint]
 * @param {React.ComponentType<{ size?: number | string }>} [props.icon]
 * @param {keyof typeof TONE_CLASSES} [props.tone]
 * @param {"remote" | "derived" | "seed" | "unavailable"} [props.availability]
 */
export default function KpiTile({
  label,
  value,
  unit,
  hint,
  icon: Icon = null,
  tone = "brand",
  availability = "remote",
}) {
  const toneClass = TONE_CLASSES[tone] ?? TONE_CLASSES.brand;
  const isUnavailable = availability === "unavailable";
  const showValue = !isUnavailable && hasChartValue(value);
  const badge = CHART_SOURCE_BADGES[availability];

  return (
    <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-3.5 transition-colors duration-200 motion-reduce:transition-none hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:bg-slate-800/70">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[0.6875rem] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {label}
        </span>
        {Icon ? (
          <span className={`rounded-lg p-1 ${toneClass}`} aria-hidden="true">
            <Icon size={16} />
          </span>
        ) : null}
      </div>

      <p className="mt-2 text-lg font-bold tabular-nums text-slate-900 dark:text-slate-50">
        {showValue ? formatChartValue(value) : "—"}
        {showValue && unit ? (
          <span className="ml-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
            {unit}
          </span>
        ) : null}
      </p>

      {hint ? (
        <p className="mt-1 text-[0.6875rem] leading-snug text-slate-500 dark:text-slate-400">
          {hint}
        </p>
      ) : null}

      {badge && availability !== "remote" ? (
        <span
          className={`mt-2 inline-flex w-fit items-center rounded-full px-2 py-0.5 text-[0.625rem] font-semibold ring-1 ${badge.className}`}
          title={badge.description}
        >
          {badge.label}
        </span>
      ) : null}
    </div>
  );
}
