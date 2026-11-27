"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CornerUpLeft, Download, Loader2, Pencil } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { PageHeading } from "@/components/common/PageHeading";
import { ActionButton } from "@/components/common/ActionButton";
import { useConfirm } from "@/components/providers/ConfirmProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { ConfigBadge } from "@/components/app/ConfigBadge";
import {
  accionesDisponibles,
  mensajeConfirmacion,
  puedeEditar,
} from "@/components/app/accionesGuia";
import { DialogoRechazo } from "@/components/app/DialogoRechazo";
import { VistaPreviaGuia } from "@/components/app/VistaPreviaGuia";
import { appConfig } from "@/src/config/app.config";
import { formatoFecha } from "@/src/services/api";
import { useAuth } from "@/src/context/AuthContext";
import {
  aprobarGuia,
  devolverGuia,
  eliminarGuia,
  inhabilitarGuia,
  obtenerGuia,
  publicarGuia,
} from "@/src/services/api";

/**
 * Visor de guía como página completa (/guias/detalle/?id=…): documento
 * GFPI-F-135 guardado, disponible para cualquier rol — la coordinación lee el
 * contenido antes de aprobar o rechazar y el instructor revisa lo que envió.
 * "Descargar PDF" abre el diálogo de impresión (el CSS @media print deja en la
 * hoja solo el documento).
 *
 * Con export estático el identificador viaja por query string (la ruta es un
 * archivo estático que el binario Go sirve directo).
 */
function VisorGuia() {
  const { sesion, permisos, config, verificando } = useAuth();
  const id = useSearchParams().get("id");
  const router = useRouter();
  const { confirm } = useConfirm();
  const { toast } = useToast();
  const [guia, setGuia] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [rechazo, setRechazo] = useState(null); // null | { titulo, mensaje, etiqueta }

  useEffect(() => {
    if (!sesion && !verificando) return;
    if (!id) {
      setError("Falta el identificador de la guía en la URL (?id=…).");
      setCargando(false);
      return;
    }
    let vigente = true;
    setCargando(true);
    setError("");
    obtenerGuia(id)
      .then((data) => {
        if (vigente) setGuia(data);
      })
      .catch((err) => {
        if (vigente) setError(err.message);
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });
    return () => {
      vigente = false;
    };
  }, [id, sesion, verificando]);

  // Guard de sesión (cliente): sin sesión activa se desvía al login.
  useEffect(() => {
    if (!verificando && !sesion) router.replace(appConfig.routes.login);
  }, [verificando, sesion, router]);

  const recargar = useCallback(async () => {
    try {
      setGuia(await obtenerGuia(id));
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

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

  const pedirAccion = useCallback(
    async (accion) => {
      if (!guia) return;
      if (accion.href) {
        router.push(accion.href);
        return;
      }
      if (accion.requiereComentario) {
        const publicada = guia.estado === "publicada";
        setRechazo({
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
      // Disparo de la mutación con el mismo feedback del front original.
      try {
        switch (accion.id) {
          case "aprobar":
            await aprobarGuia(guia.id, sesion.token);
            notificar("Guía aprobada: el instructor ya puede publicarla");
            break;
          case "publicar":
            await publicarGuia(guia.id, sesion.token);
            notificar("Guía publicada");
            break;
          case "eliminar":
            await eliminarGuia(guia.id, sesion.token);
            notificar("Guía eliminada");
            router.push(appConfig.routes.home);
            return;
          case "inhabilitar":
          case "habilitar": {
            const verbo = guia.inhabilitada ? "habilitar" : "inhabilitar";
            await inhabilitarGuia(guia.id, !guia.inhabilitada, sesion.token);
            notificar(`Guía ${verbo}da`);
            break;
          }
          default:
            break;
        }
        await recargar();
      } catch (err) {
        notificar(`No se pudo completar la acción: ${err.message}`, "error");
      }
    },
    [guia, sesion, confirm, notificar, recargar, router],
  );

  const ejecutarRechazo = useCallback(
    async (comentario) => {
      setRechazo(null);
      try {
        await devolverGuia(guia.id, comentario, sesion.token);
        notificar("Guía devuelta al borrador con tu comentario");
        await recargar();
      } catch (err) {
        notificar(`No se pudo devolver: ${err.message}`, "error");
      }
    },
    [guia, sesion, notificar, recargar],
  );

  if (verificando || (!sesion && !error)) {
    return (
      <div className="min-h-screen grid place-items-center bg-slate-50 dark:bg-slate-950">
        <Loader2 className="size-8 animate-spin text-[#39A900]" aria-hidden="true" />
        <span className="sr-only">Cargando la guía…</span>
      </div>
    );
  }

  if (cargando) {
    return (
      <DashboardShell>
        <div className="grid place-items-center py-24">
          <Loader2 className="size-8 animate-spin text-[#39A900]" aria-hidden="true" />
          <span className="sr-only">Cargando la guía…</span>
        </div>
      </DashboardShell>
    );
  }

  if (error || !guia) {
    return (
      <DashboardShell>
        <div className="max-w-md mx-auto text-center py-24 space-y-4">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            No se pudo cargar la guía
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">{error}</p>
          <ActionButton variant="secondary" onClick={() => router.push(appConfig.routes.home)}>
            <ArrowLeft className="size-4" aria-hidden="true" /> Volver al panel
          </ActionButton>
        </div>
      </DashboardShell>
    );
  }

  const acciones = accionesDisponibles(guia, permisos, sesion).filter((a) => a.id !== "ver");
  const datos = {
    titulo: guia.titulo,
    programa: guia.programa,
    descripcion: guia.descripcion || "",
    etiquetas: (guia.etiquetas ?? []).join(", "),
  };

  return (
    <DashboardShell>
      <PageHeading
        breadcrumb={[
          { label: "Inicio", href: "/dashboard" },
          { label: "Guías pedagógicas", href: "/dashboard" },
          { label: guia.titulo },
        ]}
        title={guia.titulo}
        subtitle={`${guia.programa} · autor ${guia.autorNombre || guia.autor} · actualizada el ${formatoFecha(guia.updatedAt)}`}
        actions={
          <div className="flex items-center gap-2">
            <ConfigBadge estado={guia.estado} definiciones={config.estados} />
            {guia.inhabilitada && (
              <span className="inline-flex items-center rounded-full border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-xs font-bold text-slate-600 dark:text-slate-300">
                Inhabilitada
              </span>
            )}
          </div>
        }
      />

      {puedeEditar(guia, permisos, sesion) && !guia.inhabilitada && (
        <div className="mb-4">
          <Link href={`/guias/editar/?id=${guia.id}`}>
            <ActionButton variant="secondary">
              <Pencil className="size-4" aria-hidden="true" /> Editar esta guía
            </ActionButton>
          </Link>
        </div>
      )}

      {guia.comentario && guia.estado === "borrador" && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-700 dark:text-rose-300"
        >
          <span className="inline-flex items-center gap-1.5 font-bold">
            <CornerUpLeft className="size-4 shrink-0" aria-hidden="true" /> Devuelta por la coordinación:
          </span>{" "}{guia.comentario}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap gap-2">
          {acciones.map((a) => (
            <ActionButton
              key={a.id}
              variant={
                a.variant === "brand" || a.variant === "success"
                  ? "primary"
                  : a.variant === "ghost"
                    ? "secondary"
                    : a.variant
              }
              onClick={() => pedirAccion(a)}
            >
              {a.label}
            </ActionButton>
          ))}
        </div>
        <ActionButton variant="ghost" onClick={() => window.print()}>
          <Download className="size-4" aria-hidden="true" /> Descargar PDF
        </ActionButton>
      </div>

      <VistaPreviaGuia
        datos={datos}
        momentos={guia.momentos ?? []}
        instructorNombre={guia.autorNombre || guia.autor}
      />

      {rechazo && (
        <DialogoRechazo
          titulo={rechazo.titulo}
          mensaje={rechazo.mensaje}
          etiqueta={rechazo.etiqueta}
          onConfirmar={ejecutarRechazo}
          onCancelar={() => setRechazo(null)}
        />
      )}
    </DashboardShell>
  );
}

export default function VerGuiaPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen grid place-items-center bg-slate-50 dark:bg-slate-950">
          <Loader2 className="size-8 animate-spin text-[#39A900]" aria-hidden="true" />
          <span className="sr-only">Cargando…</span>
        </div>
      }
    >
      <VisorGuia />
    </Suspense>
  );
}
