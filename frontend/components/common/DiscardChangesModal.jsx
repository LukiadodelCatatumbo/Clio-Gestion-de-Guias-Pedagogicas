"use client";

import { AlertCircle } from "lucide-react";
import { AccessibleDialog } from "./AccessibleDialog";

export function DiscardChangesModal({
  isOpen,
  onConfirmDiscard,
  onCancel,
  title = "¿Deseas descartar los cambios ingresados?",
  description = "Tienes información diligenciada en este formulario. Si decides salir ahora, todos los datos ingresados se perderán permanentemente.",
}) {
  if (!isOpen) return null;

  return (
    <AccessibleDialog
      open={isOpen}
      onClose={onCancel}
      zIndexClass="z-[80]"
      maxWidth="max-w-md"
      title=""
    >
      <div className="flex flex-col gap-4 font-sans">
        <div className="flex items-start gap-4">
          <div className="flex items-center justify-center w-12 h-12 rounded-2xl bg-amber-500/10 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 shrink-0">
            <AlertCircle className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {title}
            </h3>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {description}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
          >
            Seguir editando
          </button>
          <button
            type="button"
            onClick={onConfirmDiscard}
            className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl text-white bg-rose-600 hover:bg-rose-700 transition-colors shadow-sm cursor-pointer"
          >
            Descartar cambios
          </button>
        </div>
      </div>
    </AccessibleDialog>
  );
}
