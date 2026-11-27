"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { AccessibleDialog } from "@/components/common/AccessibleDialog";
import { ActionButton } from "@/components/common/ActionButton";
import { CampoTextoLargo } from "./CampoTextoLargo";

/**
 * Diálogo de rechazo: la coordinación devuelve la guía al borrador y deja
 * por escrito el motivo, que verá el instructor en su tarjeta. El comentario
 * es obligatorio (validación conservada del front original).
 */
export function DialogoRechazo({ titulo, mensaje, etiqueta, onConfirmar, onCancelar }) {
  const [comentario, setComentario] = useState("");
  const [error, setError] = useState("");

  const enviar = () => {
    if (!comentario.trim()) {
      setError("el comentario de rechazo es obligatorio");
      return;
    }
    onConfirmar(comentario.trim());
  };

  return (
    <AccessibleDialog
      open
      onClose={onCancelar}
      title={titulo}
      description={mensaje}
      zIndexClass="z-[80]"
      maxWidth="max-w-md"
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
          <AlertTriangle className="size-6 shrink-0" aria-hidden="true" />
          <span className="text-xs font-semibold">
            La guía volverá al estado Borrador para que el instructor la corrija.
          </span>
        </div>
        <CampoTextoLargo
          label="Comentario para el instructor"
          required
          error={error}
          rows={3}
          value={comentario}
          onChange={(e) => {
            setComentario(e.target.value);
            setError("");
          }}
          placeholder="Explica qué debe corregir y por qué se rechaza la guía…"
        />
        <div className="flex items-center justify-end gap-3 pt-2">
          <ActionButton variant="ghost" onClick={onCancelar}>
            Cancelar
          </ActionButton>
          <ActionButton variant="danger" onClick={enviar}>
            {etiqueta}
          </ActionButton>
        </div>
      </div>
    </AccessibleDialog>
  );
}

export default DialogoRechazo;
