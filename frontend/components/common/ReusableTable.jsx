"use client";

import { memo, useMemo, useState } from "react";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Inbox,
  X,
} from "lucide-react";
import { TablePageActions } from "./TablePageActions";

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50, 100];

// Fila memoizada: solo se re-renderiza si cambian `row` o `columns` (memoizar `columns` con useMemo en el consumidor).
const TableRow = memo(function TableRow({ row, columns }) {
  return (
    <tr className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 text-slate-900 dark:text-slate-100 transition-colors duration-150 motion-reduce:transition-none">
      {columns.map((col) => (
        <td
          key={col.key}
          className="px-4 py-3.5 text-xs sm:text-sm font-medium align-middle text-slate-900 dark:text-slate-100"
        >
          {col.render ? col.render(row) : row[col.key] ?? "—"}
        </td>
      ))}
    </tr>
  );
});

export function ReusableTable({
  title,
  subtitle,
  columns = [],
  data = [],
  searchPlaceholder = "Buscar en todos los registros...",
  onAdd,
  onExport,
  onImport,
  addLabel = "Agregar registro",
  emptyTitle = "No hay registros disponibles",
  emptyDescription = "Ajusta los filtros de búsqueda o registra un nuevo elemento.",
  pageSize: initialPageSize = 10,
  isLoading = false,
  className = "",
}) {
  const [query, setQuery] = useState("");
  const [colFilters, setColFilters] = useState({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const hasActiveFilters = useMemo(() => {
    if (query.trim()) return true;
    return Object.values(colFilters).some((v) => v && v !== "all" && String(v).trim() !== "");
  }, [query, colFilters]);

  const clearFilters = () => {
    setQuery("");
    setColFilters({});
    setPage(1);
  };

  const setColumnFilter = (key, value) => {
    setColFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.filter((row) => {
      if (q) {
        const matchesQuery = columns.some((c) =>
          String(row[c.key] ?? "").toLowerCase().includes(q)
        );
        if (!matchesQuery) return false;
      }
      return Object.entries(colFilters).every(([k, val]) => {
        if (!val || val === "all" || String(val).trim() === "") return true;
        return String(row[k] ?? "")
          .toLowerCase()
          .includes(String(val).trim().toLowerCase());
      });
    });
  }, [data, columns, query, colFilters]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  const startItem = filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endItem = Math.min(safePage * pageSize, filtered.length);

  const pageNumbers = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages = [1];
    if (safePage > 3) pages.push("...");
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    if (safePage < totalPages - 2) pages.push("...");
    pages.push(totalPages);
    return pages;
  }, [totalPages, safePage]);

  return (
    <section
      className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden flex flex-col font-sans mb-16 ${className}`}
    >
      {/* 1. TableHeaderBar: Título institucional + acciones superiores */}
      <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          {title && (
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              {title}
            </h2>
          )}
          {subtitle && (
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              {subtitle}
            </p>
          )}
        </div>

        <TablePageActions
          onAdd={onAdd}
          onExport={onExport}
          onImport={onImport}
          addLabel={addLabel}
        />
      </div>

      {/* 2. TableToolbar: Búsqueda global separada + Limpiar filtros */}
      <div className="p-3.5 sm:p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-80 md:w-96">
          <Search
            className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-slate-400 dark:text-slate-500 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            aria-label="Buscar en todos los registros"
            placeholder={searchPlaceholder}
            className="w-full min-h-[44px] md:min-h-0 md:h-9 pl-10 pr-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#39A900] shadow-2xs"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setPage(1);
              }}
              title="Borrar búsqueda"
              aria-label="Borrar búsqueda"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer p-0.5"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            title="Restablecer todos los filtros"
            className="inline-flex items-center gap-1 min-h-[44px] md:min-h-[34px] px-2 text-xs font-bold text-[#39A900] hover:underline cursor-pointer shrink-0"
          >
            <X className="size-3.5" aria-hidden="true" />
            <span>Limpiar filtros</span>
          </button>
        )}
      </div>

      {/* 3. TableSurface + TableHead Two-Tier con Búsqueda por Columna y Selects Protegidos */}
      <div className="overflow-x-auto overflow-y-auto max-h-[640px] custom-scrollbar">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 select-none sticky top-0 z-20">
            {/* Fila 1: Títulos de las Columnas + Punto Verde Indicador de Filtro Activo */}
            <tr>
              {columns.map((col) => {
                const rawVal = colFilters[col.key];
                const isColFiltered = Boolean(rawVal && rawVal !== "all" && String(rawVal).trim() !== "");
                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={`px-4 pt-3 pb-1 align-middle whitespace-nowrap text-[0.6875rem] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 ${col.headerClassName || ""}`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span>{col.title}</span>
                      {isColFiltered && (
                        <span
                          className="size-1.5 rounded-full bg-[#39A900] ring-2 ring-[#39A900]/30 shrink-0"
                          title="Filtro activo en esta columna"
                        />
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>

            {/* Fila 2: Filtros Two-Tier Integrados (Selects con min-w-[88px] e Inputs de Búsqueda por Columna) */}
            <tr className="border-t border-slate-200/60 dark:border-slate-700/60 bg-slate-100/60 dark:bg-slate-900/50">
              {columns.map((col) => {
                const isActionCol = col.key === "actions" || col.key === "action";
                if (isActionCol) {
                  return <th key={`filter-${col.key}`} className="px-3 py-2" />;
                }

                const currentVal = colFilters[col.key] || "";
                const hasSelectOptions = Array.isArray(col.filterOptions) && col.filterOptions.length > 0;

                if (col.filterable && hasSelectOptions) {
                  const isSelectActive = Boolean(currentVal && currentVal !== "all");
                  return (
                    <th key={`filter-${col.key}`} className="px-3 py-2 align-middle">
                      <select
                        value={currentVal || "all"}
                        onChange={(e) => setColumnFilter(col.key, e.target.value)}
                        className={`min-h-[44px] md:min-h-0 md:h-7 min-w-[88px] w-full px-2 rounded-lg bg-white dark:bg-slate-900 border text-[0.6875rem] font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-[#39A900] cursor-pointer shadow-2xs ${
                          isSelectActive
                            ? "border-[#39A900] ring-1 ring-[#39A900]/20"
                            : "border-slate-200 dark:border-slate-700"
                        }`}
                        aria-label={`Filtrar por ${col.title}`}
                      >
                        <option value="all">Todos</option>
                        {col.filterOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </th>
                  );
                }

                return (
                  <th key={`filter-${col.key}`} className="px-3 py-2 align-middle">
                    <div className="relative min-w-[110px]">
                      <Search
                        className="absolute left-2 top-1/2 -translate-y-1/2 size-3 text-slate-400 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        aria-label={`Filtrar ${col.title.toLowerCase()}...`}
                        placeholder={`Filtrar ${col.title.toLowerCase()}...`}
                        value={currentVal === "all" ? "" : currentVal}
                        onChange={(e) => setColumnFilter(col.key, e.target.value)}
                        className={`min-h-[44px] md:min-h-0 md:h-7 w-full pl-6 pr-5 text-[0.6875rem] font-medium rounded-lg border bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#39A900] transition-shadow shadow-2xs ${
                          currentVal && currentVal !== "all"
                            ? "border-[#39A900] ring-1 ring-[#39A900]/20"
                            : "border-slate-200 dark:border-slate-700"
                        }`}
                      />
                      {currentVal && currentVal !== "all" && (
                        <button
                          type="button"
                          onClick={() => setColumnFilter(col.key, "")}
                          title="Borrar filtro"
                          aria-label={`Borrar filtro de ${col.title.toLowerCase()}`}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer p-0.5"
                        >
                          <X className="size-2.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-sans">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, sIdx) => (
                <tr key={`skeleton-${sIdx}`} className="animate-pulse">
                  {columns.map((_, cIdx) => (
                    <td key={`scol-${cIdx}`} className="px-4 py-3.5">
                      <div className="h-4 bg-slate-200 dark:bg-slate-700/60 rounded-md w-3/4" />
                    </td>
                  ))}
                </tr>
              ))
            ) : pageRows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="py-12 px-4 text-center bg-slate-50/20 dark:bg-slate-900/10"
                >
                  <div className="flex flex-col items-center justify-center gap-2 max-w-xs mx-auto text-slate-400 dark:text-slate-500">
                    <div className="size-10 rounded-2xl bg-slate-100 dark:bg-slate-800/80 flex items-center justify-center text-slate-400 shadow-2xs">
                      <Inbox className="size-5 text-slate-400" aria-hidden="true" />
                    </div>
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {hasActiveFilters
                        ? "Sin coincidencias con los filtros aplicados"
                        : emptyTitle}
                    </span>
                    {hasActiveFilters ? (
                      <button
                        type="button"
                        onClick={clearFilters}
                        className="text-xs font-bold text-[#39A900] hover:underline cursor-pointer flex items-center gap-1 mt-1 min-h-[44px] md:min-h-0"
                      >
                        <X className="size-3" aria-hidden="true" />
                        <span>Limpiar filtros</span>
                      </button>
                    ) : (
                      <p className="text-xs text-slate-400">{emptyDescription}</p>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              pageRows.map((row) => (
                <TableRow key={row.id || row.code} row={row} columns={columns} />
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* 4. Pie de Paginación Integrado con Selector de Filas y Números de Página (Pagination.jsx de Olympo real) */}
      <nav
        aria-label="Paginación de tabla"
        className="flex flex-col lg:flex-row justify-between items-center px-4 py-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 gap-3 text-xs sm:text-sm select-none"
      >
        {/* Lado Izquierdo: Selector de Filas por página y conteo de registros */}
        <div className="flex items-center gap-4 flex-wrap text-slate-600 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Filas por página:
            </span>
            <select
              value={pageSize}
              aria-label="Filas por página"
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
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
              {filtered.length}
            </span>{" "}
            registros
            <span className="hidden sm:inline text-slate-400 dark:text-slate-500 ml-1.5">
              (Pág. {safePage} de {totalPages})
            </span>
          </div>
        </div>

        {/* Lado Derecho: Primera, Anterior, Números, Siguiente, Última */}
        <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap justify-center">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage(1)}
            title="Primera página"
            aria-label="Primera página"
            className="min-w-[44px] min-h-[44px] md:size-8 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-[#39A900] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ChevronsLeft className="size-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            title="Página anterior"
            aria-label="Página anterior"
            className="min-w-[44px] min-h-[44px] md:size-8 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-[#39A900] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-1">
            {pageNumbers.map((pNum, index) =>
              pNum === "..." ? (
                <span
                  key={`ellipsis-${index}`}
                  className="px-1.5 py-1 text-xs text-slate-400 dark:text-slate-500"
                >
                  ...
                </span>
              ) : (
                <button
                  key={pNum}
                  type="button"
                  onClick={() => setPage(pNum)}
                  aria-label={`Ir a página ${pNum}`}
                  aria-current={safePage === pNum ? "page" : undefined}
                  className={`min-h-[44px] min-w-[44px] md:min-h-0 md:h-8 md:min-w-[32px] px-2.5 text-xs font-bold rounded-lg border transition-shadow cursor-pointer tabular-nums ${
                    safePage === pNum
                      ? "bg-[#39A900] text-white border-[#39A900] shadow-2xs hover:bg-[#329600]"
                      : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-700 border-slate-200 dark:border-slate-800"
                  }`}
                >
                  {pNum}
                </button>
              )
            )}
          </div>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            title="Página siguiente"
            aria-label="Página siguiente"
            className="min-w-[44px] min-h-[44px] md:size-8 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-[#39A900] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage(totalPages)}
            title="Última página"
            aria-label="Última página"
            className="min-w-[44px] min-h-[44px] md:size-8 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-[#39A900] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ChevronsRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      </nav>
    </section>
  );
}
