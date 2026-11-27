import React from "react";

export function KpiStatCard({ title, value, delta, icon: Icon, className = "" }) {
  return (
    <article
      className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex items-start justify-between gap-4 font-sans ${className}`}
    >
      <div className="space-y-1 min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
          {title}
        </p>
        <p className="text-3xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-slate-100">
          {value}
        </p>
        {delta && (
          <p className="text-xs font-medium text-[#2D8600] dark:text-emerald-400">
            {delta}
          </p>
        )}
      </div>

      {Icon && (
        <div className="size-11 rounded-xl shrink-0 bg-[#39A900]/10 dark:bg-[#39A900]/20 text-[#2D8600] dark:text-emerald-400 flex items-center justify-center">
          <Icon className="size-6" aria-hidden="true" />
        </div>
      )}
    </article>
  );
}

export default KpiStatCard;
