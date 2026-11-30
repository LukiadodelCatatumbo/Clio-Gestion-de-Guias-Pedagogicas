"use client";

import {
  CheckCircle2,
  Eye,
  EyeOff,
  Pencil,
  RotateCcw,
  Send,
  Trash2,
  Undo2,
} from "lucide-react";

/**
 * Matriz de acciones visibles por rol, portada del App.jsx original sin
 * cambios de semántica (misma visibilidad y mismo orden):
 * - coordinación/superadmin (inhabilitar): Habilitar/Inhabilitar + Eliminar
 * - coordinación (aprobar): Aprobar/Rechazar en revisión, Devolver publicadas
 * - instructor: Editar propias no aprobadas/publicadas y Publicar aprobadas
 * La acción "ver" abre la página de detalle completa (/guias/detalle/?id=…).
 */

/**
 * Traduce la variante semántica de una acción a la variante que espera
 * ActionButton (brand/success → primary, ghost → secondary).
 */
export function variantBoton(variante) {
  if (variante === "brand" || variante === "success") return "primary";
  if (variante === "ghost") return "secondary";
  return variante;
}

// El instructor edita sus guías en borrador o revisión; una aprobada espera
// su publicación (o la devolución de la coordinación).
export function puedeEditar(guia, permisos, sesion) {
  return Boolean(
    permisos.editar &&
      guia.autor === sesion.usuario &&
      guia.estado !== "publicada" &&
      guia.estado !== "aprobada",
  );
}

export function accionesDisponibles(guia, permisos, sesion) {
  const acciones = [
    { id: "ver", label: "Ver", icon: Eye, variant: "ghost", href: `/guias/detalle/?id=${guia.id}` },
  ];

  if (permisos.inhabilitar) {
    if (guia.inhabilitada) {
      acciones.push({
        id: "habilitar",
        label: "Habilitar",
        icon: RotateCcw,
        variant: "success",
        requiereConfirmacion: false,
      });
    } else {
      acciones.push({
        id: "inhabilitar",
        label: "Inhabilitar",
        icon: EyeOff,
        variant: "danger",
        requiereConfirmacion: true,
      });
    }
    acciones.push({
      id: "eliminar",
      label: "Eliminar",
      icon: Trash2,
      variant: "danger",
      requiereConfirmacion: true,
    });
    return acciones;
  }

  if (permisos.aprobar) {
    if (!guia.inhabilitada && guia.estado === "revision") {
      acciones.push({
        id: "aprobar",
        label: "Aprobar",
        icon: CheckCircle2,
        variant: "brand",
        requiereConfirmacion: true,
      });
      acciones.push({
        id: "rechazar",
        label: "Rechazar",
        icon: Undo2,
        variant: "danger",
        requiereComentario: true,
      });
    }
    if (!guia.inhabilitada && guia.estado === "publicada") {
      acciones.push({
        id: "devolver",
        label: "Devolver",
        icon: Undo2,
        variant: "danger",
        requiereComentario: true,
      });
    }
    return acciones;
  }

  if (puedeEditar(guia, permisos, sesion) && !guia.inhabilitada) {
    acciones.push({
      id: "editar",
      label: "Editar",
      icon: Pencil,
      variant: "ghost",
      href: `/guias/editar/?id=${guia.id}`,
    });
  }
  if (
    permisos.publicar &&
    !guia.inhabilitada &&
    guia.estado === "aprobada" &&
    guia.autor === sesion.usuario
  ) {
    acciones.push({
      id: "publicar",
      label: "Publicar",
      icon: Send,
      variant: "brand",
      requiereConfirmacion: true,
    });
  }
  return acciones;
}

/**
 * Textos de confirmación de useConfirm() (ADR-0001), conservados del
 * front original. Habilitar no requiere confirmación.
 */
export function mensajeConfirmacion(id, guia) {
  switch (id) {
    case "inhabilitar":
      return {
        title: "Inhabilitar guía",
        description: `La guía "${guia.titulo}" quedará sin efecto para los demás usuarios mientras esté inhabilitada.`,
        confirmText: "Inhabilitar",
        tone: "danger",
      };
    case "aprobar":
      return {
        title: "Aprobar guía",
        description: `¿Aprobar la guía "${guia.titulo}"? Quedará lista para que el instructor la publique.`,
        confirmText: "Aprobar",
      };
    case "publicar":
      return {
        title: "Publicar guía",
        description: `¿Publicar la guía "${guia.titulo}"? Quedará visible para todos como Publicada.`,
        confirmText: "Publicar",
      };
    case "eliminar":
      return {
        title: "Eliminar guía",
        description: `¿Eliminar la guía "${guia.titulo}"? Esta acción no se puede deshacer.`,
        confirmText: "Eliminar",
        tone: "danger",
      };
    default:
      return null;
  }
}
