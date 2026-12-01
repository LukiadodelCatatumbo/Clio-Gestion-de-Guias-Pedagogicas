"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { construirSidebarGroups } from "@/src/config/navigation";
import { useAuth } from "@/src/context/AuthContext";

function buildBreadcrumbForHref(navHref, permisos) {
  const crumbs = [{ label: "Inicio", href: "/dashboard" }];
  if (!navHref || navHref === "/dashboard") return crumbs;

  for (const group of construirSidebarGroups(permisos)) {
    for (const item of group.items || []) {
      if (item.href === navHref) {
        crumbs.push({ label: item.label });
        return crumbs;
      }
      if (item.children) {
        const sub = item.children.find((c) => c.href === navHref);
        if (sub) {
          crumbs.push({ label: item.label, href: item.href });
          crumbs.push({ label: sub.label });
          return crumbs;
        }
      }
    }
  }
  return crumbs;
}

/**
 * Encabezado de página institucional para vistas con tabla y analítica.
 * Muestra el título H1 + subtítulo a la izquierda, y la miga de pan
 * (`Inicio › Sección › Vista`) junto a las acciones que cada página pasa en
 * `actions` (por ejemplo, los badges del visor).
 */
export function PageHeading({ navHref, title, subtitle, breadcrumb: customBreadcrumb, actions }) {
  const { permisos } = useAuth();
  const breadcrumb = customBreadcrumb || buildBreadcrumbForHref(navHref, permisos);
  const heading = title || breadcrumb[breadcrumb.length - 1]?.label || "";

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-1">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          {heading}
        </h1>
        {subtitle && (
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
        )}
      </div>

      <div className="flex items-center flex-wrap gap-3 sm:justify-end">
        <nav
          aria-label="Ubicación en la aplicación"
          className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400"
        >
          {breadcrumb.map((crumb, index) => (
            <span
              key={`${crumb.href || crumb.label}-${index}`}
              className="flex items-center gap-1.5"
            >
              {index > 0 && (
                <ChevronRight
                  className="size-3 text-slate-300 dark:text-slate-600"
                  aria-hidden="true"
                />
              )}
              {crumb.href ? (
                <Link
                  href={crumb.href}
                  className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 hover:text-[#39A900] dark:hover:text-emerald-300 transition-colors"
                >
                  {crumb.label}
                </Link>
              ) : (
                <span className="text-slate-700 dark:text-slate-200">{crumb.label}</span>
              )}
            </span>
          ))}
        </nav>

        {actions}
      </div>
    </div>
  );
}

export default PageHeading;
