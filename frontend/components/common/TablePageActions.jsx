"use client";

import { Library, Download, Upload } from "lucide-react";

const ACTION_BUTTON_CLASS =
  "group/action flex items-center justify-center min-w-[44px] min-h-[44px] md:size-9 hover:w-auto px-0 hover:px-3 gap-0 hover:gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold shadow-2xs transition-[width,padding,gap,background-color] duration-200 overflow-hidden whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#39A900]";

function TableActionButton({ icon: Icon, label, title, ariaLabel, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={ariaLabel}
      className={ACTION_BUTTON_CLASS}
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <span className="max-w-0 opacity-0 group-hover/action:max-w-xs group-hover/action:opacity-100 transition-opacity duration-200 overflow-hidden whitespace-nowrap">
        {label}
      </span>
    </button>
  );
}

export function TablePageActions({
  onAdd,
  onExport,
  onImport,
  addLabel = "Agregar registro",
  exportLabel = "Plantilla",
  importLabel = "Importar",
  canAdd = true,
  canExport = true,
  canImport = true,
}) {
  return (
    <div className="flex items-center gap-2 flex-wrap shrink-0">
      {/* canExport/canImport son capacidades del kit estándar sin
          consumidor en el piloto: ninguna página pasa onExport/onImport. */}
      {canExport && onExport && (
        <TableActionButton
          icon={Download}
          label={exportLabel}
          title="Descargar plantilla Excel"
          ariaLabel="Descargar datos"
          onClick={onExport}
        />
      )}

      {canImport && onImport && (
        <TableActionButton
          icon={Upload}
          label={importLabel}
          title="Importar archivo Excel"
          ariaLabel="Carga masiva"
          onClick={onImport}
        />
      )}

      {canAdd && onAdd && (
        <button
          type="button"
          onClick={onAdd}
          title={addLabel}
          aria-label={addLabel}
          className="group/add relative flex items-center justify-center min-w-[44px] min-h-[44px] md:!h-9 md:!w-9 hover:!w-auto px-0 hover:px-3 gap-0 hover:gap-1.5 bg-[#39A900] hover:bg-[#2d8500] text-white font-bold text-xs sm:text-sm rounded-xl shadow-xs transition-[width,padding,gap,background-color] duration-200 overflow-hidden whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#39A900] focus-visible:ring-offset-2"
        >
          <Library className="size-4 shrink-0" aria-hidden="true" />
          <span className="max-w-0 opacity-0 group-hover/add:max-w-xs group-hover/add:opacity-100 transition-opacity duration-200 overflow-hidden whitespace-nowrap">
            {addLabel}
          </span>
        </button>
      )}
    </div>
  );
}
