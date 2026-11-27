"use client";

import React from "react";
import { ActionButton } from "./ActionButton";
import { DiscardChangesModal } from "./DiscardChangesModal";
import { useDirtyStateGuard } from "@/hooks/useDirtyStateGuard";

export function FormComponent({
  title,
  description,
  onClose,
  handleSave,
  isLoading = false,
  saveButtonText = "Guardar",
  isDirty = false,
  maxWidth = "max-w-screen-sm",
  children,
}) {
  const {
    showDiscardModal,
    handleAttemptClose,
    confirmDiscard,
    cancelDiscard,
    handleBackdropClick,
  } = useDirtyStateGuard({ isDirty, onClose, isOpen: true });

  return (
    <>
      <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
        {/* Backdrop accesible */}
        <button
          type="button"
          tabIndex={-1}
          aria-label="Cerrar formulario"
          onClick={handleBackdropClick}
          className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-150 cursor-default border-0"
        />

        {/* Modal Card alineada con formComponent real (header centrado sin X redundante) */}
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className={`relative w-full ${maxWidth} rounded-2xl shadow-2xl bg-white dark:bg-slate-900 max-h-[90vh] overflow-hidden border border-slate-200 dark:border-slate-800 animate-in zoom-in-95 duration-150 flex flex-col`}
        >
          <div className="px-6 pt-6 pb-4 text-center border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">{title}</h2>
            {description && (
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                {description}
              </p>
            )}
          </div>

          {/* Grid de 2 columnas planas sin sub-grids anidados */}
          <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-4 flex-1">
            {children}
          </div>

          {/* Footer accesible con fondo tenue institucional */}
          <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 rounded-b-2xl">
            <button
              type="button"
              onClick={handleAttemptClose}
              disabled={isLoading}
              className="min-h-[44px] md:min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <ActionButton
              type="button"
              onClick={handleSave}
              loading={isLoading}
              variant="primary"
            >
              {saveButtonText}
            </ActionButton>
          </div>
        </div>
      </div>

      <DiscardChangesModal
        isOpen={showDiscardModal}
        onConfirmDiscard={confirmDiscard}
        onCancel={cancelDiscard}
      />
    </>
  );
}

export default FormComponent;
