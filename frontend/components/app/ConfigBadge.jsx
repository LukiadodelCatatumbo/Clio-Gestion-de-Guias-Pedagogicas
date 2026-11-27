"use client";

import React from "react";

/**
 * Badge cuyo color y etiqueta los define el backend vía GET /api/config
 * (estados de las guías y acciones de auditoría — el frontend no replica
 * estos valores). Renderiza con la tinta translúcida del color institucional
 * recibido, siguiendo la forma pill de StatusBadge del estándar.
 */
export function ConfigBadge({ estado, definiciones = {} }) {
  const def = definiciones[estado];
  const color = def?.color ?? "#7c8896";
  const label = def?.label ?? estado;
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-bold"
      style={{ backgroundColor: `${color}1a`, color, borderColor: color }}
    >
      <span
        className="size-1.5 rounded-full"
        style={{ backgroundColor: color }}
        aria-hidden="true"
      />
      {label}
    </span>
  );
}

export default ConfigBadge;
