import Link from "next/link";
import { FileQuestion, ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 font-sans">
      <header className="h-20 w-full bg-gradient-to-r from-[#39A900] to-[#65A30D] text-white flex items-center px-6">
        <div className="flex items-center gap-2">
          <div className="h-10 px-3 rounded-xl bg-white text-[#39A900] flex items-center justify-center font-black tracking-wider text-base">
            SENA
          </div>
          <span className="font-bold text-lg">OLYMPO</span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-8 text-center space-y-5">
          <div className="size-16 rounded-2xl bg-[#39A900]/10 dark:bg-[#39A900]/20 text-[#2D8600] dark:text-emerald-400 mx-auto flex items-center justify-center">
            <FileQuestion className="size-8" />
          </div>

          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#39A900]">
              Error 404
            </span>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              Página no encontrada
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              El recurso o módulo solicitado no existe o ha sido reubicado en la nueva estructura institucional de Olympo.
            </p>
          </div>

          <div className="pt-2">
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#39A900] hover:bg-[#2d8500] text-white text-xs font-semibold shadow-sm transition-colors"
            >
              <ArrowLeft className="size-4" />
              Regresar al Dashboard
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
