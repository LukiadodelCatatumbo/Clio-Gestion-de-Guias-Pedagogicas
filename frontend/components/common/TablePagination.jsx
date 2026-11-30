"use client";

import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50, 100];

/**
 * Pie reutilizable para las tablas locales: tamaño de página, contador y
 * navegación. La tabla solo calcula los valores y este componente se ocupa de
 * presentarlos de forma consistente.
 */
export function TablePagination({
  pageSize,
  onPageSizeChange,
  startItem,
  endItem,
  totalItems,
  page,
  totalPages,
  pageNumbers,
  onPageChange,
}) {
  return (
    <nav
      aria-label="Paginación de tabla"
      className="flex flex-col lg:flex-row justify-between items-center px-4 py-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 gap-3 text-xs sm:text-sm select-none"
    >
      <div className="flex items-center gap-4 flex-wrap text-slate-600 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Filas por página:
          </span>
          <select
            value={pageSize}
            aria-label="Filas por página"
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
            className="min-h-[44px] md:min-h-0 md:h-8 min-w-[88px] px-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#39A900] cursor-pointer shadow-2xs"
          >
            {PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>

        <div className="text-xs tabular-nums">
          Mostrando{" "}
          <span className="font-bold text-slate-900 dark:text-slate-100">
            {startItem}-{endItem}
          </span>{" "}
          de{" "}
          <span className="font-bold text-slate-900 dark:text-slate-100">
            {totalItems}
          </span>{" "}
          registros
          <span className="hidden sm:inline text-slate-400 dark:text-slate-500 ml-1.5">
            (Pág. {page} de {totalPages})
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap justify-center">
        <BotonPagina
          label="Primera página"
          Icon={ChevronsLeft}
          disabled={page <= 1}
          onClick={() => onPageChange(1)}
        />
        <BotonPagina
          label="Página anterior"
          Icon={ChevronLeft}
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
        />

        <div className="flex items-center gap-1">
          {pageNumbers.map((pageNumber, index) =>
            pageNumber === "..." ? (
              <span
                key={`ellipsis-${index}`}
                className="px-1.5 py-1 text-xs text-slate-400 dark:text-slate-500"
              >
                ...
              </span>
            ) : (
              <button
                key={pageNumber}
                type="button"
                onClick={() => onPageChange(pageNumber)}
                aria-label={`Ir a página ${pageNumber}`}
                aria-current={page === pageNumber ? "page" : undefined}
                className={`min-h-[44px] min-w-[44px] md:min-h-0 md:h-8 md:min-w-[32px] px-2.5 text-xs font-bold rounded-lg border transition-shadow cursor-pointer tabular-nums ${
                  page === pageNumber
                    ? "bg-[#39A900] text-white border-[#39A900] shadow-2xs hover:bg-[#329600]"
                    : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-700 border-slate-200 dark:border-slate-800"
                }`}
              >
                {pageNumber}
              </button>
            ),
          )}
        </div>

        <BotonPagina
          label="Página siguiente"
          Icon={ChevronRight}
          disabled={page >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
        />
        <BotonPagina
          label="Última página"
          Icon={ChevronsRight}
          disabled={page >= totalPages}
          onClick={() => onPageChange(totalPages)}
        />
      </div>
    </nav>
  );
}

function BotonPagina({ label, Icon, disabled, onClick }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title={label}
      aria-label={label}
      className="min-w-[44px] min-h-[44px] md:size-8 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-[#39A900] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
    >
      <Icon className="size-4" aria-hidden="true" />
    </button>
  );
}
