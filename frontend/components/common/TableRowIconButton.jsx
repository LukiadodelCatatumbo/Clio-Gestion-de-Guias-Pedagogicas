"use client";

import React from "react";

/**
 * Botón de acción por fila de tabla del estándar.
 * - `variant="success"` / `"brand"`: caja esmeralda con icono `#39A900` que en hover pasa a fondo `#39A900` con icono blanco.
 * - `variant="ghost"`: neutro `slate`.
 * - `variant="danger"`: carmesí `rose` para acciones destructivas.
 */
export function TableRowIconButton({
  icon: Icon,
  onClick,
  label,
  title,
  variant = "ghost", // "ghost" | "danger" | "success" | "brand"
  disabled = false,
  className = "",
}) {
  const tooltip = title || label;

  const VARIANT_STYLES = {
    ghost:
      "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent",
    danger:
      "bg-rose-50/70 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-600 hover:text-white dark:hover:bg-rose-600 dark:hover:text-white border border-rose-200/60 dark:border-rose-800/60 shadow-2xs",
    success:
      "bg-emerald-50 dark:bg-emerald-950/60 text-[#39A900] hover:bg-[#39A900] hover:text-white border border-emerald-200/60 dark:border-emerald-800/60 shadow-2xs",
    // brand usa la misma superficie que success: alias semántico.
    brand: "bg-emerald-50 dark:bg-emerald-950/60 text-[#39A900] hover:bg-[#39A900] hover:text-white border border-emerald-200/60 dark:border-emerald-800/60 shadow-2xs",
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={tooltip}
      className={`inline-flex items-center justify-center min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 md:size-8 rounded-xl transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#39A900] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${VARIANT_STYLES[variant] ?? VARIANT_STYLES.ghost} ${className}`}
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
    </button>
  );
}

export default TableRowIconButton;
