"use client";

import { Loader2 } from "lucide-react";

const VARIANT_CLASSES = {
  primary:
    "min-h-[44px] md:min-h-[2.8125rem] px-6 py-2 rounded-[8px] bg-[#39A900] hover:bg-[#2d8500] text-white font-semibold text-sm focus-visible:ring-[#39A900]",
  secondary:
    "min-h-[44px] md:min-h-[2.8125rem] px-6 py-2 rounded-[8px] bg-[#F9FAFB] hover:bg-slate-100 dark:bg-[#1a2332] dark:hover:bg-slate-800 border border-[#E5E7EB] dark:border-[#374151] text-slate-700 dark:text-slate-200 font-semibold text-sm focus-visible:ring-slate-400",
  ghost:
    "min-h-[44px] md:min-h-[2.5rem] px-4 py-2 rounded-xl bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium text-sm focus-visible:ring-[#39A900]",
  danger:
    "min-h-[44px] md:min-h-[2.8125rem] px-6 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 dark:bg-rose-700 dark:hover:bg-rose-600 text-white font-bold text-sm focus-visible:ring-rose-500",
  icon:
    "min-h-[44px] min-w-[44px] md:size-9 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 focus-visible:ring-[#39A900]",
};

export function ActionButton({
  children,
  variant = "primary",
  loading = false,
  disabled = false,
  type = "button",
  className = "",
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading}
      className={`inline-flex items-center justify-center gap-2 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 disabled:opacity-50 disabled:pointer-events-none transition-[color,background-color,border-color,transform] duration-150 motion-reduce:transition-none cursor-pointer ${VARIANT_CLASSES[variant]} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="size-4 animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
}
