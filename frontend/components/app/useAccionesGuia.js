"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useConfirm } from "@/components/providers/ConfirmProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { mensajeConfirmacion } from "@/components/app/accionesGuia";
import {
  aprobarGuia,
  devolverGuia,
  eliminarGuia,
  inhabilitarGuia,
  publicarGuia,
} from "@/src/services/api";

/**
 * Capa compartida de acciones sobre una guía: la usan el panel (filas de la
 * tabla) y el visor de detalle, que antes duplicaban notificar, el diálogo de
 * rechazo y el disparo de mutaciones. Los mensajes y la semántica son los
 * mismos en ambas superficies; las diferencias legítimas llegan como
 * callbacks (qué se recarga, a dónde navegar, qué pasa tras eliminar).
 *
 * Flujo de cada acción: href → navegar; requiereComentario → abre
 * DialogoRechazo (ejecutarRechazo lo cierra y muta); requiereConfirmacion →
 * confirm() normativo (ADR-0001); resto → mutación directa. Toda mutación
 * sigue la misma forma: api → toast de éxito → recarga.
 *
 * @param {object} opciones
 * @param {object} opciones.sesion sesión activa (aporta el token)
 * @param {() => Promise<void>} [opciones.recargar] refresco de datos tras la mutación
 * @param {(href: string) => void} [opciones.navegar] navegación para acciones con href
 * @param {() => void} [opciones.alEliminar] navegación extra tras eliminar
 *   (el visor sale al panel; el panel se queda y solo recarga)
 */
export function useAccionesGuia({ sesion, recargar, navegar, alEliminar } = {}) {
  const { confirm } = useConfirm();
  const { toast } = useToast();
  const [rechazo, setRechazo] = useState(null); // null | { guia, titulo, mensaje, etiqueta }

  // Los callbacks llegan por props y pueden cambiar en cada render (p. ej.
  // cargar depende de notificar); el ref siempre apunta al más reciente.
  const sesionRef = useRef(sesion);
  const recargarRef = useRef(recargar);
  const navegarRef = useRef(navegar);
  const alEliminarRef = useRef(alEliminar);
  useEffect(() => {
    sesionRef.current = sesion;
    recargarRef.current = recargar;
    navegarRef.current = navegar;
    alEliminarRef.current = alEliminar;
  }, [sesion, recargar, navegar, alEliminar]);

  const notificar = useCallback(
    (mensaje, variante = "success") => {
      toast({
        title: variante === "success" ? "Listo" : "Atención",
        message: mensaje,
        variant: variante,
      });
    },
    [toast],
  );

  // Disparo común de las mutaciones: api → toast de éxito → recarga; el
  // fallo avisa con el verbo concreto ("No se pudo aprobar: …").
  const ejecutarMutacion = useCallback(
    async (mutar, mensajeExito, verbo) => {
      try {
        await mutar();
        notificar(mensajeExito);
        await recargarRef.current?.();
      } catch (err) {
        notificar(`No se pudo ${verbo}: ${err.message}`, "error");
      }
    },
    [notificar],
  );

  const ejecutarAccion = useCallback(
    async (id, guia) => {
      const token = sesionRef.current?.token;
      switch (id) {
        case "aprobar":
          return ejecutarMutacion(
            () => aprobarGuia(guia.id, token),
            "Guía aprobada: el instructor ya puede publicarla",
            "aprobar",
          );
        case "publicar":
          return ejecutarMutacion(
            () => publicarGuia(guia.id, token),
            "Guía publicada",
            "publicar",
          );
        case "eliminar":
          // Eliminar es la única mutación que puede navegar en vez de
          // recargar: el visor sale al panel porque el documento ya no existe.
          try {
            await eliminarGuia(guia.id, token);
            notificar("Guía eliminada");
            if (alEliminarRef.current) {
              alEliminarRef.current();
              return;
            }
            await recargarRef.current?.();
          } catch (err) {
            notificar(`No se pudo eliminar: ${err.message}`, "error");
          }
          return;
        case "inhabilitar":
        case "habilitar": {
          const verbo = guia.inhabilitada ? "habilitar" : "inhabilitar";
          return ejecutarMutacion(
            () => inhabilitarGuia(guia.id, !guia.inhabilitada, token),
            `Guía ${verbo}da`,
            verbo,
          );
        }
        default:
          return Promise.resolve();
      }
    },
    [ejecutarMutacion, notificar],
  );

  const pedirAccion = useCallback(
    async (accion, guia) => {
      if (accion.href) {
        navegarRef.current?.(accion.href);
        return;
      }
      if (accion.requiereComentario) {
        const publicada = guia.estado === "publicada";
        setRechazo({
          guia,
          titulo: publicada ? "Devolver guía publicada" : "Rechazar guía",
          mensaje: `La guía "${guia.titulo}" volverá a Borrador. Deja por escrito qué debe corregir el instructor.`,
          etiqueta: publicada ? "Devolver" : "Rechazar",
        });
        return;
      }
      if (accion.requiereConfirmacion) {
        const opciones = mensajeConfirmacion(accion.id, guia);
        if (!opciones) return;
        const aceptado = await confirm(opciones);
        if (!aceptado) return;
      }
      await ejecutarAccion(accion.id, guia);
    },
    [confirm, ejecutarAccion],
  );

  const ejecutarRechazo = useCallback(
    async (comentario) => {
      const objetivo = rechazo?.guia;
      if (!objetivo) return;
      setRechazo(null);
      await ejecutarMutacion(
        () => devolverGuia(objetivo.id, comentario, sesionRef.current?.token),
        "Guía devuelta al borrador con tu comentario",
        "devolver",
      );
    },
    [rechazo, ejecutarMutacion],
  );

  const cerrarRechazo = useCallback(() => setRechazo(null), []);

  return { notificar, rechazo, pedirAccion, ejecutarRechazo, cerrarRechazo };
}
