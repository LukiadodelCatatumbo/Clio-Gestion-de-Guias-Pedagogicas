"use client";

import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from "react";
import { X } from "lucide-react";

const ToastContext = createContext(null);

const VARIANT_BAR = {
  default: "from-[#39A900] to-lime-400",
  success: "from-[#39A900] to-lime-400",
  error: "from-rose-600 to-rose-400",
  warning: "from-amber-500 to-amber-300",
  info: "from-cyan-600 to-cyan-400",
};

const VARIANT_HALO = {
  default: "bg-[#39A900]/10 text-[#39A900] dark:bg-[#39A900]/20 dark:text-[#4ade80]",
  success: "bg-[#39A900]/10 text-[#39A900] dark:bg-[#39A900]/20 dark:text-[#4ade80]",
  error: "bg-rose-500/10 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400",
  warning: "bg-amber-500/10 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
  info: "bg-cyan-500/10 text-cyan-600 dark:bg-cyan-500/20 dark:text-cyan-400",
};

const VARIANT_GLYPH = {
  default: "↻",
  success: "✓",
  error: "!",
  warning: "▲",
  info: "i",
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  // Timers de auto-cierre por toast: se cancelan al quitar el toast o al
  // desmontar el provider (sin fugas ni setState tras desmontar).
  const timersRef = useRef(new Map());

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const addToast = useCallback(
    ({ title, message, description, type, variant, duration = 5000, action } = {}) => {
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2);
      const resolvedVariant = variant || type || "success";
      const resolvedMessage = description || message || "";
      const newToast = { id, title, message: resolvedMessage, variant: resolvedVariant, action };
      setToasts((prev) => [...prev.slice(-2), newToast]);

      if (duration > 0) {
        const timer = setTimeout(() => {
          timersRef.current.delete(id);
          setToasts((prev) => prev.filter((t) => t.id !== id));
        }, duration);
        timersRef.current.set(id, timer);
      }
      return id;
    },
    []
  );

  const removeToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ toast: addToast, removeToast }}>
      {children}
      <div
        role="region"
        aria-live="polite"
        aria-label="Notificaciones"
        className="fixed bottom-4 right-4 z-[90] flex flex-col gap-2 w-full max-w-[400px] px-4 sm:px-0 pointer-events-none"
      >
        {toasts.map((t) => {
          const v = VARIANT_BAR[t.variant] ? t.variant : "default";
          return (
            <div
              key={t.id}
              role="status"
              data-variant={v}
              className="pointer-events-auto relative flex w-full items-start justify-between gap-3 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 pr-9 text-slate-900 dark:text-slate-100 shadow-[0_18px_40px_-18px_rgba(15,23,42,0.5)] animate-scale-in"
            >
              {/* Barra superior con degradado institucional ADR-0001 */}
              <div
                className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${VARIANT_BAR[v]}`}
                aria-hidden="true"
              />

              <span
                aria-hidden="true"
                className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold ${VARIANT_HALO[v]}`}
              >
                {VARIANT_GLYPH[v]}
              </span>

              <div className="grid min-w-0 flex-1 gap-1">
                {t.title && (
                  <p className="text-[0.8438rem] font-semibold tracking-[-0.01em] text-slate-900 dark:text-white">
                    {t.title}
                  </p>
                )}
                {t.message && (
                  <p className="text-[0.7812rem] leading-relaxed text-slate-600 dark:text-slate-400">
                    {t.message}
                  </p>
                )}
                {/* action es capacidad del kit estándar sin consumidor en
                    el piloto: nadie pasa addToast({ action }) hoy. */}
                {t.action && (
                  <div className="mt-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        t.action.onClick?.();
                        removeToast(t.id);
                      }}
                      className="inline-flex h-7 shrink-0 items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-[#39A900] hover:text-white hover:border-[#39A900] px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#39A900]"
                    >
                      {t.action.label || "Deshacer"}
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => removeToast(t.id)}
                className="absolute right-2.5 top-3 rounded-md p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-opacity cursor-pointer"
                aria-label="Cerrar notificación"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast debe ser utilizado dentro de un ToastProvider");
  return ctx;
}
