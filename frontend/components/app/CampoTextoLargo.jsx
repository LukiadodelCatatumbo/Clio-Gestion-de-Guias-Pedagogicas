"use client";

import React from "react";

/**
 * Área de texto multi-línea con la misma superficie de StandardInput del
 * estándar (extrapolación determinista para un control no catalogado):
 * fondo #F9FAFB / #1A2332 en oscuro, anillo de foco verde institucional.
 */
export function CampoTextoLargo({
  label,
  error,
  helperText,
  required = false,
  disabled = false,
  rows = 4,
  className = "",
  id: customId,
  ...props
}) {
  const autoId = React.useId();
  const inputId = customId || autoId;
  const errorId = `${inputId}-error`;
  const helperId = `${inputId}-helper`;

  return (
    <div className={`space-y-1.5 w-full ${className}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-semibold text-slate-700 dark:text-slate-300 select-none"
        >
          {label}
          {required && (
            <span className="ml-1 text-rose-600 dark:text-rose-400 font-bold" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}

      <textarea
        id={inputId}
        rows={rows}
        required={required}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={
          [error ? errorId : null, helperText ? helperId : null].filter(Boolean).join(" ") || undefined
        }
        className={`w-full px-3.5 py-2 rounded-[8px] bg-[#F9FAFB] dark:bg-[#1A2332] text-slate-900 dark:text-slate-100 text-sm border transition-colors duration-150 motion-reduce:transition-none focus:outline-none focus:ring-2 focus:ring-[#39A900] disabled:opacity-50 disabled:cursor-not-allowed resize-y ${
          error
            ? "border-rose-500 focus:ring-rose-500"
            : "border-[#E5E7EB] dark:border-[#374151] hover:border-slate-400 dark:hover:border-slate-500"
        }`}
        {...props}
      />

      {error ? (
        <p id={errorId} role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </p>
      ) : helperText ? (
        <p id={helperId} className="text-xs text-slate-500 dark:text-slate-400">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}

export default CampoTextoLargo;
