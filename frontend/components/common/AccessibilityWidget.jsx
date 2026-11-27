"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { Eye, X, Type, Contrast, Keyboard, RotateCcw, Check } from "lucide-react";

const FONT_SIZES = [
  { label: "14px Compacta", value: "14px", scaleLabel: "87.5%" },
  { label: "16px Normal", value: "16px", scaleLabel: "100%" },
  { label: "18px Grande", value: "18px", scaleLabel: "112.5%" },
  { label: "20px Muy grande", value: "20px", scaleLabel: "125%" },
];

const VALID_FONT_SIZES = new Set(FONT_SIZES.map((item) => item.value));

function resolveActionTitle(el) {
  if (!el) return "Ejecutar acción";
  if (el.dataset?.actionTitle) return el.dataset.actionTitle;
  if (el.dataset?.action) return el.dataset.action;

  const aria = el.getAttribute?.("aria-label");
  if (aria && aria.trim()) return aria.trim();

  const existingTitle = el.dataset?.originalTitle || el.getAttribute?.("title");
  if (existingTitle && existingTitle.trim() && !existingTitle.startsWith("Acción:")) {
    return existingTitle.trim();
  }

  const rawText = el.innerText ? el.innerText.trim() : "";
  const firstLine = rawText.split("\n")[0]?.trim() || "";
  if (firstLine && firstLine.length > 0 && firstLine.length <= 44) {
    return firstLine;
  }

  const html = el.innerHTML || "";
  const cls = String(el.className || "");
  if (/trash|eliminar|delete/i.test(html) || /rose-|red-/i.test(cls)) return "Eliminar registro";
  if (/pencil|edit|editar/i.test(html)) return "Editar registro";
  if (/refresh|recargar|actualizar/i.test(html)) return "Refrescar datos";
  if (/upload|subir|import/i.test(html)) return "Cargar archivo / Importar";
  if (/plus|agregar|crear/i.test(html)) return "Registrar nuevo";
  if (/bell|notif/i.test(html)) return "Ver notificaciones";
  if (/sun|moon|theme/i.test(html)) return "Cambiar tema Claro / Oscuro";
  if (el.getAttribute?.("role") === "switch") return "Alternar estado activo / inactivo";
  if (el.type === "submit") return "Guardar formulario";

  return rawText.slice(0, 40) || "Ejecutar acción";
}

function positionActionTooltip(tooltipEl, targetEl) {
  if (!tooltipEl || !targetEl) return;
  const rect = targetEl.getBoundingClientRect();
  const tipRect = tooltipEl.getBoundingClientRect();

  let top = rect.top - tipRect.height - 8;
  if (top < 10) top = rect.bottom + 8;

  let left = rect.left + rect.width / 2 - tipRect.width / 2;
  if (left < 10) left = 10;
  if (left + tipRect.width > window.innerWidth - 10) {
    left = Math.max(10, window.innerWidth - tipRect.width - 10);
  }

  tooltipEl.style.top = `${top}px`;
  tooltipEl.style.left = `${left}px`;
}

function optionClass(isActive, centered = false) {
  return `min-h-[44px] md:min-h-[2.375rem] py-2 px-3 text-xs font-semibold rounded-lg border ${
    centered ? "text-center " : ""
  }transition-[color,background-color,border-color,box-shadow] duration-150 motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#39A900] ${
    isActive
      ? "bg-[#39A900] text-white border-[#39A900] shadow-xs"
      : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
  }`;
}

export function AccessibilityWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [fontSize, setFontSize] = useState("16px");
  const [highContrast, setHighContrast] = useState(false);
  const [ready, setReady] = useState(false);
  const panelRef = useRef(null);
  const toggleBtnRef = useRef(null);

  // 1. Hidratación inicial desde localStorage (compatible con claves olympo_* y keiros_*)
  useEffect(() => {
    try {
      const storedFs =
        window.localStorage.getItem("olympo_fontSize") ||
        window.localStorage.getItem("keiros_fontSize");
      if (storedFs && VALID_FONT_SIZES.has(storedFs)) {
        setFontSize(storedFs);
      } else if (document.documentElement.dataset.fontSize && VALID_FONT_SIZES.has(document.documentElement.dataset.fontSize)) {
        setFontSize(document.documentElement.dataset.fontSize);
      }

      const storedHc =
        window.localStorage.getItem("olympo_highContrast") ??
        window.localStorage.getItem("keiros_highContrast");
      if (storedHc !== null) {
        setHighContrast(storedHc === "true");
      } else {
        setHighContrast(document.documentElement.classList.contains("high-contrast"));
      }
    } catch {
      // Ignorar restricciones de storage
    }
    setReady(true);
  }, []);

  // 2. Aplicar Tamaño de Tipografía (html.style.fontSize + data-font-size) y Alto Contraste (.high-contrast)
  useEffect(() => {
    if (!ready || typeof document === "undefined") return;
    const root = document.documentElement;
    if (fontSize === "16px") {
      root.style.fontSize = "";
      delete root.dataset.fontSize;
    } else {
      root.style.fontSize = fontSize;
      root.dataset.fontSize = fontSize;
    }
    root.classList.toggle("high-contrast", Boolean(highContrast));

    try {
      if (fontSize === "16px") {
        window.localStorage.removeItem("olympo_fontSize");
        window.localStorage.removeItem("keiros_fontSize");
      } else {
        window.localStorage.setItem("olympo_fontSize", fontSize);
        window.localStorage.setItem("keiros_fontSize", fontSize);
      }
      if (!highContrast) {
        window.localStorage.removeItem("olympo_highContrast");
        window.localStorage.removeItem("keiros_highContrast");
      } else {
        window.localStorage.setItem("olympo_highContrast", "true");
        window.localStorage.setItem("keiros_highContrast", "true");
      }
    } catch {
      // Ignorar restricciones de storage
    }
  }, [fontSize, highContrast, ready]);

  // 3. Tooltips descriptivos de acción ("Acción: ...") exclusivos cuando Alto Contraste está activo (paridad 1:1 Olympo)
  useEffect(() => {
    if (typeof document === "undefined") return undefined;

    const cleanupTitles = () => {
      document.querySelectorAll("[data-original-title]").forEach((el) => {
        if (el.dataset.originalTitle) {
          el.setAttribute("title", el.dataset.originalTitle);
        } else {
          el.removeAttribute("title");
        }
        delete el.dataset.originalTitle;
      });
    };

    if (!highContrast) {
      document.getElementById("high-contrast-action-tooltip")?.remove();
      cleanupTitles();
      return undefined;
    }

    let tooltipEl = document.getElementById("high-contrast-action-tooltip");
    if (!tooltipEl) {
      tooltipEl = document.createElement("div");
      tooltipEl.id = "high-contrast-action-tooltip";
      tooltipEl.setAttribute("role", "tooltip");
      tooltipEl.setAttribute("aria-hidden", "true");
      document.body.appendChild(tooltipEl);
    }

    let activeBtn = null;

    const showForTarget = (rawTarget) => {
      const btn = rawTarget?.closest?.(
        'button, [role="button"], [role="switch"], a[href], input[type="button"], input[type="submit"]'
      );
      if (!btn || btn.tagName === "BODY" || btn.tagName === "HTML" || btn.tagName === "MAIN") {
        if (activeBtn && tooltipEl) {
          tooltipEl.style.display = "none";
          activeBtn = null;
        }
        return;
      }

      activeBtn = btn;
      const rawTitle = resolveActionTitle(btn);
      const actionText = rawTitle.startsWith("Acción:") ? rawTitle : `Acción: ${rawTitle}`;

      if (btn.dataset.originalTitle === undefined) {
        btn.dataset.originalTitle = btn.getAttribute("title") || "";
      }
      btn.setAttribute("title", actionText);

      tooltipEl.textContent = actionText;
      tooltipEl.style.display = "block";
      positionActionTooltip(tooltipEl, btn);
    };

    const handleMouseOver = (e) => showForTarget(e.target);
    const handleFocusIn = (e) => showForTarget(e.target);
    const handleMouseOut = (e) => {
      const related = e.relatedTarget;
      if (activeBtn && (!related || !activeBtn.contains(related))) {
        tooltipEl.style.display = "none";
        activeBtn = null;
      }
    };
    const handleHide = () => {
      if (tooltipEl) tooltipEl.style.display = "none";
      activeBtn = null;
    };

    document.addEventListener("mouseover", handleMouseOver, true);
    document.addEventListener("focusin", handleFocusIn, true);
    document.addEventListener("mouseout", handleMouseOut, true);
    document.addEventListener("focusout", handleHide, true);
    window.addEventListener("scroll", handleHide, true);

    return () => {
      document.removeEventListener("mouseover", handleMouseOver, true);
      document.removeEventListener("focusin", handleFocusIn, true);
      document.removeEventListener("mouseout", handleMouseOut, true);
      document.removeEventListener("focusout", handleHide, true);
      window.removeEventListener("scroll", handleHide, true);
      tooltipEl?.remove();
      cleanupTitles();
    };
  }, [highContrast]);

  // 4. Atajos globales: Alt + A (por code KeyA o key a/A) para alternar y Escape para cerrar
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.altKey && (e.code === "KeyA" || e.key === "a" || e.key === "A")) {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (e.key === "Escape" && isOpen) {
        e.preventDefault();
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  // 5. Trampa de foco accesible dentro del Drawer abierto y devolución del foco al disparador
  useEffect(() => {
    if (!isOpen) return undefined;

    const prevFocused = document.activeElement;
    const timer = setTimeout(() => {
      if (panelRef.current) {
        const focusable = panelRef.current.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length > 0) focusable[0].focus();
      }
    }, 50);

    const trapFocus = (e) => {
      if (e.key !== "Tab" || !panelRef.current) return;
      const focusable = panelRef.current.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", trapFocus);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", trapFocus);
      if (prevFocused && typeof prevFocused.focus === "function") {
        prevFocused.focus();
      }
    };
  }, [isOpen]);

  const handleReset = useCallback(() => {
    setFontSize("16px");
    setHighContrast(false);
    if (typeof document !== "undefined") {
      document.documentElement.style.fontSize = "";
      delete document.documentElement.dataset.fontSize;
      document.documentElement.classList.remove("high-contrast");
      document.getElementById("high-contrast-action-tooltip")?.remove();
    }
    try {
      window.localStorage.removeItem("olympo_fontSize");
      window.localStorage.removeItem("keiros_fontSize");
      window.localStorage.removeItem("olympo_highContrast");
      window.localStorage.removeItem("keiros_highContrast");
    } catch {
      // Ignorar restricciones de storage
    }
  }, []);

  const currentScale = FONT_SIZES.find((f) => f.value === fontSize)?.scaleLabel || "100%";

  return (
    <>
      {/* Botón flotante siempre anclado en bottom-4 right-4 z-50 con icono Eye */}
      <button
        ref={toggleBtnRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Abrir panel de accesibilidad"
        title="Accesibilidad (Alt + A)"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        className="fixed bottom-4 right-4 z-50 flex items-center justify-center size-12 p-3 rounded-full bg-[#39A900] hover:bg-[#2d8500] text-white shadow-lg hover:scale-105 active:scale-95 transition-transform duration-200 motion-reduce:transition-none cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-[#39A900]/50"
      >
        <Eye className="w-6 h-6" aria-hidden="true" />
      </button>

      {/* Drawer lateral derecho de altura completa (AccessibilityPanel de Olympo real — backdrop nítido sin blur para ver cambios en vivo) */}
      {isOpen && (
        <div className="fixed inset-0 z-[70] flex justify-end">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Cerrar panel de accesibilidad"
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 bg-slate-950/45 animate-fade-in motion-reduce:animate-none cursor-default border-0"
          />

          <div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="accessibility-title"
            className="relative z-[70] w-full max-w-sm h-full bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col justify-between animate-slide-left motion-reduce:animate-none font-sans"
          >
            {/* Cabecera del Drawer */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-[#39A900]/10 text-[#39A900]" aria-hidden="true">
                  <Eye className="w-5 h-5" />
                </div>
                <div>
                  <h2
                    id="accessibility-title"
                    className="text-base font-bold text-slate-900 dark:text-white"
                  >
                    Panel de Accesibilidad
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Ajustes de visualización y navegación
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 p-2 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#39A900] cursor-pointer"
                aria-label="Cerrar panel de accesibilidad"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Contenido con scroll */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6 custom-scrollbar">
              {/* Sección 1: Modo de Alto Contraste */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                  <Contrast className="w-4 h-4 text-[#39A900]" aria-hidden="true" />
                  <span>Modo de Alto Contraste</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Incrementa el contraste de bordes, fondos y textos para mayor legibilidad (WCAG AAA) y activa etiquetas descriptivas de acción.
                </p>
                <div className="grid grid-cols-2 gap-2 pt-1" role="group" aria-label="Modo de Alto Contraste">
                  <button
                    type="button"
                    aria-pressed={!highContrast}
                    onClick={() => setHighContrast(false)}
                    className={optionClass(!highContrast, true)}
                  >
                    Desactivado
                  </button>
                  <button
                    type="button"
                    aria-pressed={highContrast}
                    onClick={() => setHighContrast(true)}
                    className={optionClass(highContrast, true)}
                  >
                    Activado
                  </button>
                </div>
              </div>

              {/* Sección 2: Tamaño de Tipografía */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    <Type className="w-4 h-4 text-[#39A900]" aria-hidden="true" />
                    <span>Tamaño de Tipografía</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[0.6875rem] font-bold tabular-nums bg-[#39A900]/10 text-[#2D8600] dark:text-emerald-300 border border-[#39A900]/25">
                    {fontSize} ({currentScale})
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Ajusta proporcionalmente la dimensión del texto y controles en toda la plataforma.
                </p>
                <div className="grid grid-cols-2 gap-2 pt-1" role="group" aria-label="Tamaño de Tipografía">
                  {FONT_SIZES.map((item) => {
                    const active = fontSize === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setFontSize(item.value)}
                        className={optionClass(active, true)}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sección 3: Navegación por Teclado */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                  <Keyboard className="w-4 h-4 text-[#39A900]" aria-hidden="true" />
                  <span>Navegación por Teclado</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Atajos configurados para optimizar el desplazamiento rápido:
                </p>
                <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3 border border-slate-200/80 dark:border-slate-700/60 space-y-2 text-xs">
                  {[
                    { label: "Abrir / Cerrar Panel", keys: "Alt + A" },
                    { label: "Cerrar Panel", keys: "Esc" },
                    { label: "Avanzar Elemento", keys: "Tab" },
                    { label: "Retroceder Elemento", keys: "Shift + Tab" },
                  ].map((row) => (
                    <div key={row.keys} className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-400">{row.label}</span>
                      <kbd className="px-2 py-0.5 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-md font-mono text-[0.6875rem] text-slate-800 dark:text-slate-200 shadow-2xs">
                        {row.keys}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Pie del Drawer: Restablecer + Listo */}
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleReset}
                className="min-h-[44px] md:min-h-[2.5rem] flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Restablecer</span>
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="min-h-[44px] md:min-h-[2.5rem] flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-[#39A900] hover:bg-[#2d8500] rounded-lg transition-colors motion-reduce:transition-none shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#39A900] cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Listo</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
