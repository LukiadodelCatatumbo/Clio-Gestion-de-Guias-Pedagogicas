"use client";

import React, { createContext, useContext, useState, useCallback, useRef } from "react";
import { Loader2 } from "lucide-react";
import { AccessibleDialog } from "../common/AccessibleDialog";

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
  const [config, setConfig] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const resolverRef = useRef(null);

  const confirm = useCallback((options = {}) => {
    return new Promise((resolve) => {
      if (resolverRef.current) {
        resolverRef.current(false);
      }
      resolverRef.current = resolve;
      setConfig({
        title: "¿Confirmar acción?",
        message: options.description || options.message || "Esta acción requiere confirmación explícita.",
        confirmText: "Confirmar",
        cancelText: "Cancelar",
        tone: "default", // "default" | "danger"
        impacts: [],
        hint: null,
        ...options,
      });
    });
  }, []);

  const handleClose = (result) => {
    if (isSubmitting) return;
    setConfig(null);
    if (resolverRef.current) {
      resolverRef.current(result);
      resolverRef.current = null;
    }
  };

  const handleConfirm = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      // onConfirmAction es capacidad del kit estándar sin consumidor en el
      // piloto (mensajeConfirmacion no la envía); se conserva por plantilla.
      if (config?.onConfirmAction) {
        await config.onConfirmAction();
      }
      handleClose(true);
    } catch (err) {
      console.error("Error executing confirm action:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isDanger = config?.tone === "danger";

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}
      {config && (
        <AccessibleDialog
          open={Boolean(config)}
          onClose={() => handleClose(false)}
          zIndexClass="z-[80]"
          maxWidth="max-w-lg"
          title=""
          showCloseButton={false}
        >
          <div className="relative flex flex-col gap-4 font-sans pt-1">
            {/* Barra superior institucional con degradado ADR-0001 */}
            <div
              className={`-mx-6 -mt-5 h-1.5 bg-gradient-to-r ${
                isDanger
                  ? "from-rose-600 to-rose-400"
                  : "from-[#39A900] to-lime-400"
              }`}
              aria-hidden="true"
            />

            <div className="flex items-start gap-3.5 text-left">
              <span
                aria-hidden="true"
                className={`mt-0.5 grid size-11 shrink-0 place-items-center rounded-full text-lg font-bold ${
                  isDanger
                    ? "bg-rose-500/10 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400"
                    : "bg-[#39A900]/10 dark:bg-[#39A900]/20 text-[#39A900]"
                }`}
              >
                {isDanger ? "!" : "↻"}
              </span>

              <div className="min-w-0 flex-1">
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  {config.title}
                </h3>
                {(config.description || config.message) && (
                  <p className="mt-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {config.description || config.message}
                  </p>
                )}
              </div>
            </div>

            {config.impacts && config.impacts.length > 0 && (
              <dl className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50">
                {config.impacts.map((row) => (
                  <div
                    key={row.label}
                    className="flex gap-3 border-b border-slate-200 dark:border-slate-700/80 px-3.5 py-2.5 text-xs leading-relaxed last:border-b-0"
                  >
                    <dt className="min-w-[7.5rem] font-semibold text-slate-700 dark:text-slate-200">
                      {row.label}
                    </dt>
                    <dd className="text-slate-600 dark:text-slate-400 font-medium">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}

            <div
              className={`flex flex-col-reverse sm:flex-row items-center gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800 ${
                config.hint ? "sm:justify-between" : "sm:justify-end"
              }`}
            >
              {config.hint && (
                <span className="text-[0.7188rem] text-slate-500 dark:text-slate-400">
                  {config.hint}
                </span>
              )}
              <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleClose(false)}
                  className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {config.cancelText}
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleConfirm}
                  className={`inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl text-white transition-colors shadow-sm disabled:opacity-50 cursor-pointer ${
                    isDanger
                      ? "bg-rose-600 hover:bg-rose-700 dark:bg-rose-700 dark:hover:bg-rose-600"
                      : "bg-[#39A900] hover:bg-[#2d8500]"
                  }`}
                >
                  {isSubmitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                  {config.confirmText}
                </button>
              </div>
            </div>
          </div>
        </AccessibleDialog>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm debe ser utilizado dentro de un ConfirmProvider");
  return ctx;
}
