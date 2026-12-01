/**
 * ============================================================================
 * CAPA DE ADAPTACIÓN: Estructura de Navegación y Catálogo Spotlight (Ctrl+K)
 * ============================================================================
 * Define aquí los módulos, submenús acordeón y elementos indexados en el
 * buscador global (Ctrl+K) del Header.
 *
 * La navegación depende de la matriz de permisos del backend (GET /api/me).
 * Los componentes que la necesitan la derivan con `construirSidebarGroups`
 * a partir de `permisos` del AuthContext (no hay estado global mutable: los
 * grupos se recalculan cuando cambian los permisos del rol activo).
 */

import {
  Home,
  FileText,
  FilePlus2,
  ScrollText,
} from "lucide-react";

/**
 * Construye los grupos del menú lateral para la fila de permisos del rol
 * activo ({ crear, editar, aprobar, publicar, eliminar, inhabilitar,
 * auditoria }). Es una función pura: mismos permisos, mismos grupos.
 */
export function construirSidebarGroups(permisos = {}) {
  const p = permisos || {};
  const grupos = [
    {
      category: null,
      items: [{ label: "Inicio", href: "/dashboard", icon: Home }],
    },
  ];

  if (p.crear) {
    grupos.push({
      category: "GESTIÓN FORMATIVA",
      items: [{ label: "Nueva guía", href: "/guias/nueva", icon: FilePlus2 }],
    });
  }

  const accionesSistema = [
    { label: "Listado de guías", href: "/dashboard", icon: FileText },
  ];

  if (p.auditoria) {
    accionesSistema.push({ label: "Auditoría", href: "/auditoria", icon: ScrollText });
  }

  grupos.push({ category: "SISTEMA", items: accionesSistema });
  return grupos;
}

// Elementos indexados en la búsqueda global del Header (Ctrl+K). Es estático:
// no depende de permisos (el acceso real se valida en el backend).
export const spotlightItems = [
  {
    id: "mod-dashboard",
    category: "module",
    originLabel: "Módulo Principal",
    code: "GUI-001",
    secondaryMeta: "Inicio",
    title: "Panel de guías pedagógicas",
    subtitle:
      "Listado completo de guías de aprendizaje con filtros por estado y programa",
    href: "/dashboard",
    icon: Home,
  },
  {
    id: "mod-nueva-guia",
    category: "module",
    originLabel: "Módulo de Gestión Formativa",
    code: "GUI-NUE",
    secondaryMeta: "Creación",
    title: "Nueva guía de aprendizaje",
    subtitle:
      "Asistente por pasos con el formato GFPI-F-135: identificación, momentos y vista previa",
    href: "/guias/nueva",
    icon: FilePlus2,
  },
  {
    id: "mod-auditoria",
    category: "module",
    originLabel: "Módulo de Sistema",
    code: "GUI-AUD",
    secondaryMeta: "Seguridad",
    title: "Registro de auditoría",
    subtitle:
      "Quién hizo qué en la plataforma: sesiones y cambios sobre las guías",
    href: "/auditoria",
    icon: ScrollText,
  },
];
