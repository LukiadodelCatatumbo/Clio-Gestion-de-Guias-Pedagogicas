export default function Loading() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-950">
      <div className="flex flex-col items-center gap-4">
        <div className="size-12 rounded-full border-4 border-slate-200 dark:border-slate-800 border-t-[#39A900] animate-spin" />
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Cargando entorno Olympo...
        </p>
      </div>
    </div>
  );
}
