/**
 * ============================================================================
 * CAPA DE ADAPTACIÓN: Estructura de Navegación y Catálogo Spotlight (Ctrl+K)
 * ============================================================================
 * Define aquí los módulos, submenús acordeón y elementos indexados en el
 * buscador global multicategoría del Header.
 *
 * La navegación depende de la matriz de permisos del backend (GET /api/me):
 * AuthContext llama a setPermisos() antes de renderizar cualquier vista del
 * shell, y `sidebarGroups` es un getter que reconstruye los grupos con los
 * módulos permitidos para el rol activo.
 */

import {
  Home,
  BookOpen,
  FileText,
  FilePlus2,
  ScrollText,
} from "lucide-react";

export const navigationConfig = {
  // Matriz de permisos del rol activo ({ crear, editar, aprobar, publicar,
  // eliminar, inhabilitar, auditoria }). La alimenta AuthContext.
  _permisos: {},

  setPermisos(permisos = {}) {
    this._permisos = permisos || {};
  },

  get sidebarGroups() {
    const p = this._permisos || {};
    const grupos = [
      {
        category: null,
        items: [{ label: "Inicio", href: "/dashboard", icon: Home }],
      },
      {
        category: "GESTIÓN FORMATIVA",
        items:
          p.crear || p.editar
            ? [
                {
                  label: "Guías pedagógicas",
                  icon: BookOpen,
                  children: [
                    { label: "Todas las guías", href: "/dashboard", icon: FileText },
                    { label: "Nueva guía", href: "/guias/nueva", icon: FilePlus2 },
                  ],
                },
              ]
            : [{ label: "Guías pedagógicas", href: "/dashboard", icon: BookOpen }],
      },
    ];
    if (p.auditoria) {
      grupos.push({
        category: "SISTEMA",
        items: [{ label: "Auditoría", href: "/auditoria", icon: ScrollText }],
      });
    }
    return grupos;
  },

  // Elementos multicategoría indexados en la búsqueda global del Header (Ctrl+K)
  spotlightItems: [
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
  ],
};

export default navigationConfig;
