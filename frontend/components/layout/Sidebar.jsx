"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, X } from "lucide-react";
import { construirSidebarGroups } from "@/src/config/navigation";
import { useAuth } from "@/src/context/AuthContext";

function matchesHref(pathname, href) {
  if (!href) return false;
  // Normaliza la barra final: con output: "export" + trailingSlash las rutas
  // vivas terminan en "/" (/dashboard/) y los href canónicos no (/dashboard).
  const normaliza = (ruta) => (ruta || "").split("?")[0].replace(/\/+$/, "") || "/";
  return normaliza(pathname) === normaliza(href);
}

// Estados visuales compartidos por los ítems del nav: un solo lugar define
// qué significa activo/inactivo en cada modo (recogido 48px / expandido 256px).
const estadoItemColapsado = (activo) =>
  activo
    ? "bg-[#39A900] text-white shadow-sm font-bold"
    : "text-slate-600 dark:text-slate-300 hover:bg-[#39A900] hover:text-white dark:hover:bg-[#39A900] dark:hover:text-white hover:shadow-xs";
const estadoItemExpandido = (activo) =>
  activo
    ? "bg-[#39A900] text-white font-bold shadow-xs hover:bg-[#329600]"
    : "text-slate-700 dark:text-slate-300 hover:text-[#39A900] dark:hover:text-emerald-400 hover:bg-emerald-50/60 dark:hover:bg-slate-800/80";
const estadoIconoColapsado = (activo) => (activo ? "text-white" : "text-current");
const estadoIconoExpandido = (activo) =>
  activo
    ? "text-white"
    : "text-slate-500 dark:text-slate-400 group-hover/menuItem:text-[#39A900] dark:group-hover/menuItem:text-emerald-400";

/** Título de sección en modo expandido; separador con title en modo recogido. */
function EtiquetaSeccion({ categoria, collapsed }) {
  if (!categoria) return null;
  if (collapsed) {
    return (
      <div className="w-full flex items-center justify-center my-1.5 py-0.5" title={categoria}>
        <div className="w-5 h-px bg-slate-200 dark:bg-slate-800 rounded-full" />
      </div>
    );
  }
  return (
    <div className="px-3 pt-3.5 pb-1">
      <p className="nav-section-label text-[0.625rem] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500">
        {categoria}
      </p>
    </div>
  );
}

/** Ítem sin submenú: icono cuadrado en modo recogido, fila completa en expandido. */
function EnlaceSimple({ item, isActive, collapsed, onCloseMobile }) {
  const Icon = item.icon;
  if (collapsed) {
    return (
      <Link
        href={item.href || "/dashboard"}
        data-tip={item.label}
        data-active={isActive}
        aria-label={item.label}
        className={`size-9 rounded-xl flex items-center justify-center nav-item nav-item-collapsed nav-tip cursor-pointer select-none outline-none group/singleBtn shadow-2xs ${estadoItemColapsado(isActive)}`}
      >
        <Icon
          className={`size-4 shrink-0 nav-icon ${estadoIconoColapsado(isActive)}`}
          aria-hidden="true"
        />
      </Link>
    );
  }
  return (
    <div className="px-1 py-0.5">
      <Link
        href={item.href || "/dashboard"}
        data-active={isActive}
        onClick={onCloseMobile}
        className={`group/menuItem flex items-center gap-2.5 text-xs font-semibold px-3 py-2.5 min-h-[44px] md:min-h-0 md:h-10 rounded-xl nav-item cursor-pointer w-full select-none ${estadoItemExpandido(isActive)}`}
      >
        <Icon
          className={`size-4 shrink-0 nav-icon ${estadoIconoExpandido(isActive)}`}
          aria-hidden="true"
        />
        <span className="truncate nav-label">{item.label}</span>
      </Link>
    </div>
  );
}

/**
 * Ítem con submenú en modo recogido: botón size-9 con popover flotante hacia
 * la derecha (NavCollapsedMenu del estándar). Cierra con Escape o clic fuera
 * (manejado por el nav padre).
 */
function MenuColapsado({ item, childActive, isPopoverOpen, onToggle, pathname }) {
  const Icon = item.icon;
  return (
    <div className="relative flex items-center justify-center">
      <button
        type="button"
        data-tip={item.label}
        data-active={childActive}
        aria-label={item.label}
        aria-expanded={isPopoverOpen}
        onClick={onToggle}
        className={`size-9 rounded-xl flex items-center justify-center nav-item nav-item-collapsed nav-tip cursor-pointer select-none outline-none relative group/collapsedBtn shadow-2xs ${estadoItemColapsado(childActive)}`}
      >
        <Icon
          className={`size-4 shrink-0 nav-icon ${estadoIconoColapsado(childActive)}`}
          aria-hidden="true"
        />
        {childActive && (
          <span className="absolute top-1 right-1 size-1.5 rounded-full bg-white ring-1 ring-[#39A900]" />
        )}
      </button>

      {isPopoverOpen && (
        <div
          role="menu"
          aria-label={`Submenú de ${item.label}`}
          className="absolute left-full top-0 ml-3 min-w-[210px] p-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xl z-50 animate-scale-in font-sans"
        >
          <div className="px-2.5 py-1.5 text-[0.625rem] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 border-b border-slate-100 dark:border-slate-800/80 mb-1">
            {item.label}
          </div>
          <div className="space-y-0.5">
            {item.children.map((ch) => {
              const ChildIcon = ch.icon;
              const activo = matchesHref(pathname, ch.href);
              return (
                <Link
                  key={ch.href}
                  href={ch.href}
                  role="menuitem"
                  onClick={onToggle}
                  className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold cursor-pointer select-none nav-popover-item outline-none ${
                    activo
                      ? "bg-[#39A900] text-white font-bold shadow-xs"
                      : "text-slate-700 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-slate-800 hover:text-[#39A900] dark:hover:text-emerald-400"
                  }`}
                >
                  {ChildIcon && (
                    <ChildIcon
                      className={`size-4 shrink-0 ${activo ? "text-white" : "text-slate-400 dark:text-slate-500"}`}
                      aria-hidden="true"
                    />
                  )}
                  <span className="truncate">{ch.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Ítem con submenú en modo expandido: acordeón con rotación de ChevronRight
 * y panel colapsable animado por la clase nav-collapsible de globals.css.
 */
function AcordeonItem({ item, childActive, isExpanded, onToggle, pathname, onCloseMobile }) {
  const Icon = item.icon;
  return (
    <div className="px-1 py-0.5">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isExpanded}
        data-active={childActive}
        className={`group/menuItem w-full flex items-center justify-between gap-2 text-xs font-semibold px-3 py-2.5 min-h-[44px] md:min-h-0 md:h-10 rounded-xl nav-item cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#39A900] ${estadoItemExpandido(childActive)}`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon
            className={`size-4 shrink-0 nav-icon ${estadoIconoExpandido(childActive)}`}
            aria-hidden="true"
          />
          <span className="truncate nav-label">{item.label}</span>
        </span>
        <ChevronRight
          className={`size-3.5 shrink-0 transition-transform duration-200 ${
            isExpanded ? "rotate-90" : "rotate-0"
          } ${
            childActive
              ? "text-white"
              : "text-slate-400 dark:text-slate-500 group-hover/menuItem:text-[#39A900] dark:group-hover/menuItem:text-emerald-400"
          }`}
          aria-hidden="true"
        />
      </button>

      <div className="nav-collapsible" data-open={isExpanded} aria-hidden={!isExpanded}>
        <div>
          <div className="ml-3 mr-0 my-1 border-l-2 border-slate-200 dark:border-slate-700/80 pl-2 pr-0 space-y-0.5">
            {item.children.map((ch, chIdx) => {
              const ChildIcon = ch.icon;
              const activo = matchesHref(pathname, ch.href);
              return (
                <Link
                  key={ch.href}
                  href={ch.href}
                  tabIndex={isExpanded ? 0 : -1}
                  data-active={activo}
                  style={{ "--i": chIdx }}
                  onClick={onCloseMobile}
                  className={`group/sub flex items-center gap-2.5 px-3 py-2 min-h-[44px] md:min-h-[34px] rounded-lg text-xs font-medium nav-item nav-child select-none ${
                    activo
                      ? "bg-[#39A900] text-white font-bold shadow-xs hover:bg-[#329600]"
                      : "text-slate-600 dark:text-slate-400 hover:text-[#39A900] dark:hover:text-emerald-400 hover:bg-emerald-50/70 dark:hover:bg-slate-800"
                  }`}
                >
                  <ChildIcon
                    className={`size-3.5 shrink-0 nav-icon ${
                      activo
                        ? "text-white"
                        : "text-slate-400 dark:text-slate-500 group-hover/sub:text-[#39A900] dark:group-hover/sub:text-emerald-400"
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate nav-label">{ch.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function Sidebar({ isCollapsed, isMobileOpen, onCloseMobile }) {
  const pathname = usePathname();
  const { permisos } = useAuth();
  const groups = useMemo(() => construirSidebarGroups(permisos), [permisos]);
  const [collapsedPopover, setCollapsedPopover] = useState(null);
  const navRef = useRef(null);

  const initialOpen = useMemo(() => {
    const map = {};
    groups.forEach((g) => {
      g.items.forEach((item) => {
        if (item.children?.some((ch) => matchesHref(pathname, ch.href))) {
          map[item.label] = true;
        }
      });
    });
    return map;
  }, [groups, pathname]);

  const [openGroups, setOpenGroups] = useState(initialOpen);

  useEffect(() => {
    const onDocMouseDown = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setCollapsedPopover(null);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setCollapsedPopover(null);
      }
    };
    document.addEventListener("mousedown", onDocMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const toggleGroup = (label) => {
    setOpenGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  const renderSidebarNav = (collapsedMode) => (
    <nav
      ref={collapsedMode ? navRef : undefined}
      aria-label="Navegación principal"
      className={`py-2 transition-colors duration-200 select-none ${
        collapsedMode
          ? "px-1 space-y-1.5 flex flex-col items-center w-full"
          : "px-1.5 space-y-0.5"
      }`}
    >
      {groups.map((group, gIdx) => (
        <div
          key={gIdx}
          className={collapsedMode ? "w-full flex flex-col items-center space-y-1.5" : "w-full space-y-0.5"}
        >
          <EtiquetaSeccion categoria={group.category} collapsed={collapsedMode} />

          <div className={collapsedMode ? "w-full flex flex-col items-center space-y-1.5" : "space-y-0.5"}>
            {group.items.map((item) => {
              const hasChildren = Array.isArray(item.children) && item.children.length > 0;

              if (!hasChildren) {
                return (
                  <EnlaceSimple
                    key={item.href || item.label}
                    item={item}
                    isActive={matchesHref(pathname, item.href)}
                    collapsed={collapsedMode}
                    onCloseMobile={onCloseMobile}
                  />
                );
              }

              const childActive = item.children.some((ch) => matchesHref(pathname, ch.href));
              const isExpanded = Boolean(openGroups[item.label]);
              const isPopoverOpen = collapsedPopover === item.label;

              if (collapsedMode) {
                return (
                  <MenuColapsado
                    key={item.label}
                    item={item}
                    childActive={childActive}
                    isPopoverOpen={isPopoverOpen}
                    onToggle={() =>
                      setCollapsedPopover((prev) => (prev === item.label ? null : item.label))
                    }
                    pathname={pathname}
                  />
                );
              }

              return (
                <AcordeonItem
                  key={item.label}
                  item={item}
                  childActive={childActive}
                  isExpanded={isExpanded}
                  onToggle={() => toggleGroup(item.label)}
                  pathname={pathname}
                  onCloseMobile={onCloseMobile}
                />
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <>
      {/* Spacer de flujo Desktop / Tablet (>= 768px) para sincronizar el ancho con el aside fijo */}
      <div
        aria-hidden="true"
        className={`hidden md:block shrink-0 transition-[width] duration-200 ease-linear ${
          isCollapsed ? "w-[3rem]" : "w-[16rem]"
        }`}
      />

      {/* Sidebar Fijo Desktop / Tablet (>= 768px) bajo el Header de 80px */}
      <aside
        className={`hidden md:flex fixed top-20 bottom-0 left-0 z-40 h-[calc(100svh-5rem)] shrink-0 flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-[width] duration-200 ease-linear ${
          isCollapsed ? "w-[3rem] overflow-visible" : "w-[16rem] overflow-y-auto custom-scrollbar"
        }`}
      >
        {renderSidebarNav(isCollapsed)}
      </aside>

      {/* Drawer Móvil (< 768px) sobre z-50 */}
      {isMobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <button
            type="button"
            aria-label="Cerrar menú móvil"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm animate-fade-in cursor-default border-0"
          />
          <div className="relative w-[18rem] max-w-[80vw] h-full bg-white dark:bg-slate-900 shadow-2xl flex flex-col z-50 animate-in slide-in-from-left duration-200">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="font-bold text-sm text-slate-900 dark:text-white">Menú</span>
              <button
                type="button"
                onClick={onCloseMobile}
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Cerrar menú móvil"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto custom-scrollbar">
              {renderSidebarNav(false)}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
