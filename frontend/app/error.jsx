"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";

export default function ErrorPage({ error, reset }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-950 font-sans">
      <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-8 text-center space-y-5">
        <div className="size-16 rounded-2xl bg-rose-500/10 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 mx-auto flex items-center justify-center">
          <AlertTriangle className="size-8" />
        </div>

        <div className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
            Error de Ejecución
          </span>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Ha ocurrido un problema
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
            Se produjo una excepción inesperada al cargar la vista. Puedes reintentar la operación sin perder tu sesión.
          </p>
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold shadow-sm hover:opacity-90 transition-opacity cursor-pointer"
          >
            <RotateCcw className="size-4" />
            Reintentar operación
          </button>
        </div>
      </div>
    </div>
  );
}
