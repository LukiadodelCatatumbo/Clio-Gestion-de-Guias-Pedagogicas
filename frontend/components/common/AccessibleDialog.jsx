"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { ciclarFocoTab, focoInicial } from "@/components/common/foco";

export function AccessibleDialog({
  open,
  onClose,
  title,
  description,
  children,
  // footer y headerAlign son capacidades del kit estándar sin consumidor en
  // el piloto: se conservan para no desviar la plantilla institucional.
  footer,
  maxWidth = "max-w-screen-sm",
  zIndexClass = "z-[70]",
  headerAlign = "left",
  showCloseButton = true,
}) {
  const titleId = useId();
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement;
    const panel = panelRef.current;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose?.();
        return;
      }
      if (e.key === "Tab") ciclarFocoTab(panel, e);
    };

    document.addEventListener("keydown", handleKeyDown);
    focoInicial(panel)?.focus();

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (prevFocus && typeof prevFocus.focus === "function") prevFocus.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[4px]`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className={`w-full ${maxWidth} max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-150`}
      >
        {title && (
          <div
            className={`px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3 ${
              headerAlign === "center" ? "justify-center text-center" : "justify-between"
            }`}
          >
            <div>
              <h2 id={titleId} className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {title}
              </h2>
              {description && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{description}</p>
              )}
            </div>
            {showCloseButton && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar ventana"
                className="inline-flex items-center justify-center size-9 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#39A900] cursor-pointer"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6">{children}</div>

        {footer && (
          <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900 flex items-center justify-end gap-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
