"use client";

import { Loader2 } from "lucide-react";

/**
 * Pantalla de carga a pantalla completa para los guardes de sesión y la
 * primera carga de datos de cada página: spinner institucional girando con
 * el mensaje accesible oculto. El marcado es idéntico en todas las páginas;
 * solo cambia el texto accesible.
 *
 * @param {object} props
 * @param {string} [props.mensaje] texto para lectores de pantalla
 */
export function PantallaCargando({ mensaje = "Cargando…" }) {
  return (
    <div className="min-h-screen grid place-items-center bg-slate-50 dark:bg-slate-950">
      <Loader2 className="size-8 animate-spin text-[#39A900]" aria-hidden="true" />
      <span className="sr-only">{mensaje}</span>
    </div>
  );
}

export default PantallaCargando;
