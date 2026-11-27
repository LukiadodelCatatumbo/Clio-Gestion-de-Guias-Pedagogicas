"use client";

import React, { useState } from "react";
import { AccessibleDialog } from "./AccessibleDialog";
import { DropZone } from "./DropZone";
import { ActionButton } from "./ActionButton";
import { CheckCircle2, ArrowRight, ArrowLeft, AlertCircle } from "lucide-react";

export function BulkUploadWizard({ isOpen, onClose, onComplete }) {
  const [step, setStep] = useState(1);
  const [file, setFile] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleReset = () => {
    setStep(1);
    setFile(null);
    setIsProcessing(false);
    onClose?.();
  };

  const handleNext = async () => {
    if (step === 1 && file) {
      setStep(2);
    } else if (step === 2) {
      setIsProcessing(true);
      await new Promise((r) => setTimeout(r, 800));
      setIsProcessing(false);
      setStep(3);
    } else if (step === 3) {
      onComplete?.();
      handleReset();
    }
  };

  if (!isOpen) return null;

  return (
    <AccessibleDialog
      open={isOpen}
      onClose={handleReset}
      maxWidth="max-w-xl"
      title="Asistente de Carga Masiva Institucional"
      description="Importación por lotes de registros desde plantillas Excel oficiales SENA."
    >
      <div className="space-y-6 font-sans">
        {/* Stepper institucional */}
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          {[
            { num: 1, label: "Carga de archivo" },
            { num: 2, label: "Revisión y validación" },
            { num: 3, label: "Resultado final" },
          ].map((s) => (
            <div key={s.num} className="flex items-center gap-2">
              <div
                className={`size-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                  step === s.num
                    ? "bg-[#39A900] text-white"
                    : step > s.num
                    ? "bg-[#2D8600] text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-400"
                }`}
              >
                {step > s.num ? "✓" : s.num}
              </div>
              <span
                className={`text-xs font-medium hidden sm:inline ${
                  step >= s.num ? "text-slate-900 dark:text-white" : "text-slate-400"
                }`}
              >
                {s.label}
              </span>
            </div>
          ))}
        </div>

        {/* Paso 1: DropZone */}
        {step === 1 && (
          <div className="space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Descarga la plantilla estandarizada y asegúrate de no modificar los encabezados de columna requeridos por el sistema.
            </p>
            <DropZone onFileSelect={setFile} />
          </div>
        )}

        {/* Paso 2: Revisión */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-2 text-xs">
              <div className="flex justify-between font-semibold">
                <span className="text-slate-600 dark:text-slate-400">Archivo seleccionado:</span>
                <span className="text-slate-900 dark:text-slate-200">{file?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">Registros detectados:</span>
                <span className="font-mono font-bold text-slate-900 dark:text-slate-200">28 filas</span>
              </div>
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                <span>Validación de estructura:</span>
                <span className="font-bold flex items-center gap-1">
                  <CheckCircle2 className="size-3.5" /> 100% Conforme
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Paso 3: Resultado */}
        {step === 3 && (
          <div className="text-center py-6 space-y-3">
            <div className="size-14 rounded-2xl bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center">
              <CheckCircle2 className="size-8" />
            </div>
            <h4 className="text-base font-bold text-slate-900 dark:text-white">
              Importación completada con éxito
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              Se han procesado e incorporado 28 nuevos registros al sistema institucional sin incidencias.
            </p>
          </div>
        )}

        {/* Botones de acción */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
          {step > 1 && step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-xl text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors"
            >
              <ArrowLeft className="size-4" /> Atrás
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="px-4 py-2 text-xs font-semibold rounded-xl text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors"
            >
              {step === 3 ? "Cerrar" : "Cancelar"}
            </button>
            {step < 3 ? (
              <ActionButton
                type="button"
                onClick={handleNext}
                disabled={step === 1 && !file}
                loading={isProcessing}
                variant="primary"
              >
                {step === 1 ? "Continuar a revisión" : "Procesar registros"}
                <ArrowRight className="size-4 ml-1" />
              </ActionButton>
            ) : (
              <ActionButton
                type="button"
                onClick={handleReset}
                variant="primary"
              >
                Finalizar asistente
              </ActionButton>
            )}
          </div>
        </div>
      </div>
    </AccessibleDialog>
  );
}

export default BulkUploadWizard;
