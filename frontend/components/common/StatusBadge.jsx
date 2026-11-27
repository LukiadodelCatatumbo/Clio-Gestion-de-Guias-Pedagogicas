export function StatusBadge({ status = "activo", label }) {
  const key =
    typeof status === "boolean"
      ? status
        ? "activo"
        : "inactivo"
      : String(status).toLowerCase();

  const BADGE_VARIANTS = {
    activo: {
      pill: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
      dot: "bg-[#39A900]",
    },
    activa: {
      pill: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
      dot: "bg-[#39A900]",
    },
    aprobado: {
      pill: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
      dot: "bg-[#39A900]",
    },
    inactivo: {
      pill: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700",
      dot: "bg-slate-400",
    },
    inactiva: {
      pill: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700",
      dot: "bg-slate-400",
    },
    rechazado: {
      pill: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
      dot: "bg-rose-500",
    },
    pendiente: {
      pill: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
      dot: "bg-amber-500",
    },
  };

  const variant = BADGE_VARIANTS[key] ?? {
    pill: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
    dot: "bg-slate-400",
  };

  const displayLabel =
    label ?? (typeof status === "boolean" ? (status ? "Activa" : "Inactiva") : status);

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border whitespace-nowrap ${variant.pill}`}
    >
      <span className={`size-1.5 rounded-full ${variant.dot}`} aria-hidden="true" />
      {displayLabel}
    </span>
  );
}

export default StatusBadge;
