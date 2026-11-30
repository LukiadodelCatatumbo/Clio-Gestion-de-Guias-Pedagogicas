"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  X,
  Zap,
  Package,
  Clock,
  Sparkles,
  ArrowUpRight,
  CornerDownLeft,
  SearchX,
  RotateCcw,
} from "lucide-react";
import { navigationConfig } from "@/src/config/navigation";

// El piloto solo indexa módulos del aplicativo; ampliar SEARCH_CATEGORIES
// únicamente si aparecen nuevos tipos de contenido.
const SEARCH_CATEGORIES = {
  module: {
    id: "module",
    label: "Módulos y Rutas",
    shortLabel: "Módulos",
    badgeClass:
      "bg-emerald-50 text-[#007832] border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/70",
    Icon: Package,
  },
};

const CATEGORY_ORDER = ["module"];

function isEditableElement(target) {
  if (!target || typeof target.tagName !== "string") return false;
  const tagName = target.tagName.toLowerCase();
  return (
    tagName === "input" ||
    tagName === "textarea" ||
    tagName === "select" ||
    Boolean(target.isContentEditable)
  );
}

function HighlightText({ text = "", query = "" }) {
  const cleanText = String(text || "");
  const cleanQuery = String(query || "").trim();
  if (!cleanQuery) return <>{cleanText}</>;

  const lowerText = cleanText.toLowerCase();
  const lowerQuery = cleanQuery.toLowerCase();
  const matchIdx = lowerText.indexOf(lowerQuery);
  if (matchIdx === -1) return <>{cleanText}</>;

  const before = cleanText.slice(0, matchIdx);
  const match = cleanText.slice(matchIdx, matchIdx + cleanQuery.length);
  const after = cleanText.slice(matchIdx + cleanQuery.length);

  return (
    <>
      {before}
      <mark className="bg-[#39A900]/20 dark:bg-[#39A900]/35 text-[#007832] dark:text-emerald-200 font-bold rounded px-0.5">
        {match}
      </mark>
      {after}
    </>
  );
}

function normalizeSpotlightItem(item, idx) {
  return {
    id: item.id || `spot-${idx}`,
    title: item.title || "Elemento",
    subtitle:
      item.subtitle ||
      `Acceso directo institucional • ${item.href || "/dashboard"}`,
    category: "module",
    originLabel: item.originLabel || SEARCH_CATEGORIES.module.shortLabel,
    code: item.code || null,
    secondaryMeta: item.secondaryMeta || null,
    href: item.href || "/dashboard",
  };
}

/**
 * Fila de resultado del listbox. Recibe su índice global ya calculado (el
 * mismo que gobierna el teclado y aria-activedescendant), nunca uno propio.
 */
function ResultRow({ fila, isActive, query, onSelect, onHover, onRemoveRecent }) {
  const { item, indice, allowRemoveRecent } = fila;
  const catCfg = SEARCH_CATEGORIES[item.category] || SEARCH_CATEGORIES.module;
  const CatIcon = catCfg.Icon;

  return (
    <div className="group flex items-center gap-1 mx-1.5">
      <button
        type="button"
        id={`global-search-option-${indice}`}
        role="option"
        aria-selected={isActive}
        onMouseEnter={() => onHover(indice)}
        onClick={() => onSelect(item)}
        className={`flex flex-1 items-center justify-between gap-3 py-2 px-3 rounded-xl text-left cursor-pointer transition-colors duration-150 ${
          isActive
            ? "bg-slate-100/90 dark:bg-slate-800/90 text-slate-900 dark:text-white ring-1 ring-slate-200/90 dark:ring-slate-700/80"
            : "hover:bg-slate-50/80 dark:hover:bg-slate-800/40 text-slate-800 dark:text-slate-100"
        }`}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors duration-150 ${
              isActive
                ? "bg-[#39A900]/15 text-[#39A900] dark:bg-[#39A900]/25 dark:text-emerald-300 border border-[#39A900]/30"
                : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200/60 dark:border-slate-700/60"
            }`}
          >
            <CatIcon className="w-4 h-4" strokeWidth={1.65} aria-hidden="true" />
          </div>

          <div className="flex flex-col min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[0.8125rem] font-semibold text-slate-900 dark:text-white truncate leading-snug">
                <HighlightText text={item.title} query={query} />
              </span>
              {item.code && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[0.625rem] font-mono font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 shrink-0">
                  <HighlightText text={item.code} query={query} />
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-[0.6875rem] text-slate-500 dark:text-slate-400 truncate mt-0.5 leading-tight">
              <span
                className={`inline-flex items-center px-1.5 py-0 rounded text-[0.625rem] font-semibold border shrink-0 ${catCfg.badgeClass}`}
              >
                <HighlightText text={item.originLabel} query={query} />
              </span>
              {item.secondaryMeta && (
                <>
                  <span className="text-slate-300 dark:text-slate-600">•</span>
                  <span className="font-medium text-slate-600 dark:text-slate-300 shrink-0">
                    {item.secondaryMeta}
                  </span>
                </>
              )}
              <span className="text-slate-300 dark:text-slate-600">•</span>
              <span className="truncate text-slate-500 dark:text-slate-400">
                <HighlightText text={item.subtitle} query={query} />
              </span>
            </div>
          </div>
        </div>

        <div
          className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.625rem] font-semibold transition-opacity duration-150 ${
            isActive
              ? "text-[#39A900] dark:text-emerald-400 opacity-100"
              : "text-slate-400 dark:text-slate-500 opacity-0 group-hover:opacity-100"
          }`}
        >
          {isActive ? (
            <CornerDownLeft className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
          ) : (
            <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          )}
        </div>
      </button>

      {allowRemoveRecent && (
        <button
          type="button"
          aria-label={`Eliminar ${item.title} de búsquedas recientes`}
          onClick={() => onRemoveRecent(item.id)}
          className="p-1 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-200/60 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          title="Quitar del historial"
        >
          <X className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function GlobalSearchBar({
  placeholder = "Buscar guías, módulos y acciones…",
}) {
  const router = useRouter();
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  const allItems = useMemo(() => {
    const raw = navigationConfig.spotlightItems || [];
    return raw.map((it, idx) => normalizeSpotlightItem(it, idx));
  }, []);

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [activeIndex, setActiveIndex] = useState(0);
  // El historial arranca vacío: solo registra selecciones reales del usuario.
  const [recentIds, setRecentIds] = useState([]);

  const openSearch = useCallback(() => {
    setIsOpen(true);
    setActiveIndex(0);
  }, []);

  const closeSearch = useCallback(() => setIsOpen(false), []);

  const recentSearches = useMemo(
    () =>
      recentIds
        .map((id) => allItems.find((it) => it.id === id))
        .filter(Boolean)
        .slice(0, 3),
    [recentIds, allItems]
  );

  const recommendedShortcuts = useMemo(() => allItems.slice(0, 5), [allItems]);

  const filteredResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allItems.filter((item) => {
      if (activeCategory !== "all" && item.category !== activeCategory) {
        return false;
      }
      if (!q) return true;
      const haystack = `${item.title} ${item.subtitle} ${item.originLabel} ${item.code || ""} ${item.secondaryMeta || ""}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [allItems, query, activeCategory]);

  const groups = useMemo(() => {
    const map = new Map();
    for (const catKey of CATEGORY_ORDER) {
      const catItems = filteredResults.filter((it) => it.category === catKey);
      if (catItems.length > 0) {
        map.set(catKey, {
          category: catKey,
          label: SEARCH_CATEGORIES[catKey].label,
          items: catItems,
        });
      }
    }
    return Array.from(map.values());
  }, [filteredResults]);

  const hasActiveQuery = query.trim().length > 0;

  // Filas visibles en un único array plano: el índice dentro de este array es
  // EL índice de navegación (teclado y aria-activedescendant quedan
  // sincronizados por construcción, sin contadores mutables en el render).
  const enCategoria = useCallback(
    (it) => activeCategory === "all" || it.category === activeCategory,
    [activeCategory],
  );

  const filasPlanas = useMemo(() => {
    const filas = [];
    const empujar = (item, seccion, allowRemoveRecent) =>
      filas.push({ item, seccion, allowRemoveRecent, indice: filas.length });
    if (hasActiveQuery) {
      for (const grupo of groups) {
        for (const item of grupo.items) empujar(item, "group", false);
      }
    } else {
      for (const item of recentSearches.filter(enCategoria)) empujar(item, "recent", true);
      for (const item of recommendedShortcuts.filter(enCategoria)) empujar(item, "shortcut", false);
    }
    return filas;
  }, [hasActiveQuery, groups, recentSearches, recommendedShortcuts, enCategoria]);

  // Una sola fuente de verdad para la navegación por teclado.
  const navigableItems = useMemo(() => filasPlanas.map((f) => f.item), [filasPlanas]);

  // Secciones para el render: mismas filas, agrupadas por su origen.
  const recientesVisibles = filasPlanas.filter((f) => f.seccion === "recent");
  const atajosVisibles = filasPlanas.filter((f) => f.seccion === "shortcut");
  const gruposVisibles = useMemo(
    () =>
      CATEGORY_ORDER.map((categoria) => ({
        categoria,
        label: SEARCH_CATEGORIES[categoria].label,
        filas: filasPlanas.filter((f) => f.seccion === "group" && f.item.category === categoria),
      })).filter((g) => g.filas.length > 0),
    [filasPlanas],
  );

  const handleSelect = useCallback(
    (item) => {
      if (!item) return;
      setRecentIds((prev) => [item.id, ...prev.filter((id) => id !== item.id)].slice(0, 4));
      closeSearch();
      if (item.href && router?.push) {
        router.push(item.href);
      }
    },
    [closeSearch, router]
  );

  const handleRemoveRecent = useCallback((id) => {
    setRecentIds((prev) => prev.filter((item) => item !== id));
  }, []);

  const handleClearRecent = useCallback(() => {
    setRecentIds([]);
  }, []);

  const handleClearSearch = useCallback(() => {
    setQuery("");
    setActiveCategory("all");
    setActiveIndex(0);
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, []);

  // Atajos globales: Ctrl+K, Cmd+K y /
  useEffect(() => {
    const onGlobalKeyDown = (event) => {
      const isCmdOrCtrlK =
        (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k";
      const isSlash =
        event.key === "/" &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !isEditableElement(event.target);

      if (isCmdOrCtrlK || isSlash) {
        event.preventDefault();
        openSearch();
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.select?.();
        }
      } else if (event.key === "Escape" && isOpen) {
        closeSearch();
        inputRef.current?.blur();
      }
    };

    window.addEventListener("keydown", onGlobalKeyDown);
    return () => window.removeEventListener("keydown", onGlobalKeyDown);
  }, [isOpen, openSearch, closeSearch]);

  // Cierre al hacer clic fuera
  useEffect(() => {
    const onDocMouseDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        closeSearch();
      }
    };
    document.addEventListener("mousedown", onDocMouseDown);
    return () => document.removeEventListener("mousedown", onDocMouseDown);
  }, [closeSearch]);

  const handleInputKeyDown = (event) => {
    if (!isOpen) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) =>
        navigableItems.length > 0 ? (prev + 1) % navigableItems.length : 0
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) =>
        navigableItems.length > 0
          ? (prev - 1 + navigableItems.length) % navigableItems.length
          : 0
      );
    } else if (event.key === "Enter" && navigableItems[activeIndex]) {
      event.preventDefault();
      handleSelect(navigableItems[activeIndex]);
    }
  };

  const filterPills = [
    { id: "all", label: "Todos", Icon: Zap },
    ...CATEGORY_ORDER.map((catKey) => ({
      id: catKey,
      label: SEARCH_CATEGORIES[catKey].shortLabel,
      Icon: SEARCH_CATEGORIES[catKey].Icon,
    })),
  ];

  return (
    <div
      ref={containerRef}
      data-testid="global-search-container"
      className={`relative w-full min-w-0 mx-auto transition-transform duration-300 ease-out ${
        isOpen ? "max-w-2xl sm:scale-[1.01]" : "max-w-xl"
      }`}
    >
      {/* Backdrop ligero bajo el Header (top-20 z-40) cuando el Spotlight está abierto */}
      {isOpen && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Cerrar panel de búsqueda"
          onClick={closeSearch}
          className="fixed inset-0 top-20 z-40 bg-slate-950/15 dark:bg-slate-950/45 backdrop-blur-[1.5px] transition-opacity duration-200 cursor-default border-0"
        />
      )}

      {/* Cuerpo del Input tipo Píldora en el Header con diseño translúcido constante */}
      <div className="group relative z-50 w-full min-w-0 flex items-center rounded-full backdrop-blur-md bg-white/20 hover:bg-white/25 focus-within:bg-white/30 text-white border border-white/30 hover:border-white/40 focus-within:border-white/60 shadow-xs focus-within:ring-2 focus-within:ring-white/30 transition-shadow duration-300 ease-out">
        <Search
          className="absolute left-3.5 w-4 h-4 text-white/90 group-hover:text-white group-focus-within:text-white group-focus-within:scale-105 transition-transform duration-300 ease-out pointer-events-none"
          strokeWidth={1.75}
          aria-hidden="true"
        />

        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          aria-controls="global-search-listbox"
          aria-activedescendant={
            isOpen && activeIndex >= 0 ? `global-search-option-${activeIndex}` : undefined
          }
          aria-autocomplete="list"
          aria-label="Buscar en la plataforma"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(0);
            if (!isOpen) openSearch();
          }}
          onFocus={openSearch}
          onKeyDown={handleInputKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          className="w-full min-w-0 min-h-[44px] md:min-h-0 md:h-10 pl-9 pr-8 sm:pl-10 sm:pr-20 text-xs font-medium bg-transparent text-white placeholder:text-white/80 rounded-full border-none outline-none focus:ring-0 truncate"
        />

        <div className="absolute right-2.5 sm:right-3 flex items-center gap-1.5">
          {query && (
            <button
              type="button"
              aria-label="Limpiar búsqueda"
              onClick={handleClearSearch}
              className="p-1 rounded-full text-white/80 hover:text-white hover:bg-white/20 transition-colors cursor-pointer"
              title="Limpiar texto"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}

          <kbd
            aria-hidden="true"
            className="hidden sm:inline-flex items-center text-[0.625rem] font-semibold text-white/90 bg-white/15 border border-white/25 rounded px-1.5 py-0.5 pointer-events-none select-none leading-none shadow-2xs"
          >
            Ctrl K
          </kbd>
        </div>
      </div>

      {/* Smart Dropdown Flotante bajo la Píldora del Header */}
      {isOpen && (
        <div
          id="global-search-listbox"
          role="listbox"
          aria-label="Resultados de búsqueda global"
          className="fixed sm:absolute left-2 right-2 sm:left-0 sm:right-0 top-[5.25rem] sm:top-[calc(100%+0.5rem)] z-50 sm:w-full sm:min-w-[520px] lg:min-w-[620px] max-w-2xl mx-auto rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl text-slate-900 dark:text-white border border-slate-200/80 dark:border-slate-700/80 shadow-2xl overflow-hidden origin-top animate-scale-in"
        >
          {/* Cabecera: Pills de Categoría + Chips de Historial Rápido */}
          <div className="flex flex-col gap-1.5 px-3 py-2 bg-slate-50/70 dark:bg-slate-800/50 border-b border-slate-200/60 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2 overflow-x-auto scrollbar-hide">
              <div className="flex items-center gap-1">
                {filterPills.map(({ id, label, Icon }) => {
                  const isSelected = activeCategory === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setActiveCategory(id);
                        setActiveIndex(0);
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[0.6875rem] font-semibold transition duration-150 cursor-pointer shrink-0 ${
                        isSelected
                          ? "bg-[#39A900] text-white shadow-2xs scale-[1.02]"
                          : "bg-white/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200/70 dark:border-slate-700/70"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {!hasActiveQuery && recentSearches.length > 0 && (
              <div className="flex items-center gap-1.5 pt-0.5 overflow-x-auto scrollbar-hide">
                <span className="inline-flex items-center gap-1 text-[0.625rem] font-semibold text-slate-400 dark:text-slate-500 shrink-0 pl-0.5">
                  <Clock className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                  <span>Recientes:</span>
                </span>

                {recentSearches.map((recentItem) => (
                  <div
                    key={`chip-${recentItem.id}`}
                    className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-md text-[0.6875rem] font-medium bg-slate-100/90 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700 hover:border-[#39A900]/40 transition-colors shrink-0"
                  >
                    <button
                      type="button"
                      onClick={() => handleSelect(recentItem)}
                      className="truncate max-w-[140px] hover:text-[#39A900] transition-colors cursor-pointer"
                    >
                      {recentItem.title}
                    </button>
                    <button
                      type="button"
                      aria-label={`Quitar ${recentItem.title}`}
                      onClick={() => handleRemoveRecent(recentItem.id)}
                      className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                    >
                      <X className="w-2.5 h-2.5" strokeWidth={2} aria-hidden="true" />
                    </button>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={handleClearRecent}
                  className="ml-auto text-[0.625rem] font-medium text-slate-400 hover:text-rose-500 transition-colors shrink-0 px-1 cursor-pointer"
                >
                  Limpiar
                </button>
              </div>
            )}
          </div>

          {/* Cuerpo Scrolleable */}
          <div className="max-h-[58vh] sm:max-h-[360px] overflow-y-auto py-1.5 custom-scrollbar">
            {!hasActiveQuery ? (
              <div className="space-y-2">
                {recientesVisibles.length > 0 && (
                  <div>
                    <div className="flex items-center justify-between px-3.5 py-1">
                      <span className="inline-flex items-center gap-1.5 text-[0.625rem] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        <Clock className="w-3 h-3 text-[#39A900]" strokeWidth={1.75} aria-hidden="true" />
                        <span>Historial reciente</span>
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      {recientesVisibles.map((fila) => (
                        <ResultRow
                          key={`recent-${fila.item.id}`}
                          fila={fila}
                          isActive={activeIndex === fila.indice}
                          query={query}
                          onSelect={handleSelect}
                          onHover={setActiveIndex}
                          onRemoveRecent={handleRemoveRecent}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {atajosVisibles.length > 0 && (
                  <div>
                    <div className="flex items-center justify-between px-3.5 py-1">
                      <span className="inline-flex items-center gap-1.5 text-[0.625rem] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        <Sparkles className="w-3 h-3 text-[#39A900]" strokeWidth={1.75} aria-hidden="true" />
                        <span>Accesos directos recomendados</span>
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      {atajosVisibles.map((fila) => (
                        <ResultRow
                          key={`shortcut-${fila.item.id}`}
                          fila={fila}
                          isActive={activeIndex === fila.indice}
                          query={query}
                          onSelect={handleSelect}
                          onHover={setActiveIndex}
                          onRemoveRecent={handleRemoveRecent}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : gruposVisibles.length > 0 ? (
              <div className="space-y-2">
                {gruposVisibles.map(({ categoria, label, filas }) => (
                  <div key={categoria}>
                    <div className="flex items-center justify-between px-3.5 py-1">
                      <span className="text-[0.625rem] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        {label}
                      </span>
                      <span className="text-[0.625rem] font-medium text-slate-400 dark:text-slate-500">
                        {filas.length}
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      {filas.map((fila) => (
                        <ResultRow
                          key={`group-${fila.item.id}`}
                          fila={fila}
                          isActive={activeIndex === fila.indice}
                          query={query}
                          onSelect={handleSelect}
                          onHover={setActiveIndex}
                          onRemoveRecent={handleRemoveRecent}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="px-5 py-6 text-center flex flex-col items-center justify-center">
                <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 flex items-center justify-center mb-2 border border-slate-200/70 dark:border-slate-700">
                  <SearchX className="w-4 h-4" strokeWidth={1.65} aria-hidden="true" />
                </div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Sin resultados para &ldquo;{query}&rdquo;
                </p>
                <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5 max-w-xs">
                  Solo se indexan los módulos del aplicativo: panel de guías, nueva guía y auditoría.
                </p>
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="mt-3.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[0.6875rem] font-semibold bg-[#39A900] text-white hover:bg-[#2d8500] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Limpiar búsqueda</span>
                </button>
              </div>
            )}
          </div>

          {/* Footer minimalista de una sola línea */}
          <div className="flex items-center justify-between px-3.5 py-1.5 bg-slate-50/70 dark:bg-slate-800/50 border-t border-slate-200/60 dark:border-slate-800 text-[0.625rem] font-medium text-slate-400 dark:text-slate-500 select-none">
            <div className="flex items-center gap-2">
              <span>↑↓ Navegar</span>
              <span>•</span>
              <span>↵ Abrir</span>
              <span>•</span>
              <span>Esc Cerrar</span>
            </div>
            <span>
              {hasActiveQuery
                ? `${filteredResults.length} ${filteredResults.length === 1 ? "resultado" : "resultados"}`
                : "Búsqueda global"}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export default GlobalSearchBar;
