"use client";

import { useRef, useCallback } from "react";
import { useToast } from "@/components/providers/ToastProvider";

/**
 * Hook para ejecutar acciones con capacidad de reversión (Deshacer) ADR-0001.
 * Muestra un Toast durante 6 segundos con el botón de revertir.
 */
export function useUndoableAction() {
  const { toast } = useToast();
  const timerRef = useRef(null);

  const executeUndoable = useCallback(
    ({
      title = "Acción realizada",
      message,
      onExecute,
      onUndo,
      duration = 6000,
    }) => {
      // Ejecución optimista inicial
      onExecute?.();

      let undone = false;

      toast({
        title,
        message,
        type: "warning",
        duration,
        action: {
          label: "Deshacer",
          onClick: () => {
            if (!undone) {
              undone = true;
              clearTimeout(timerRef.current);
              onUndo?.();
            }
          },
        },
      });
    },
    [toast]
  );

  return { executeUndoable };
}

export default useUndoableAction;
