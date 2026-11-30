"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CornerUpLeft, Download, Loader2, Pencil } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { PageHeading } from "@/components/common/PageHeading";
import { PantallaCargando } from "@/components/common/PantallaCargando";
import { ActionButton } from "@/components/common/ActionButton";
import { ConfigBadge } from "@/components/app/ConfigBadge";
import { BadgeInhabilitada } from "@/components/app/BadgeInhabilitada";
import { accionesDisponibles, puedeEditar, variantBoton } from "@/components/app/accionesGuia";
import { DialogoRechazo } from "@/components/app/DialogoRechazo";
import { useAccionesGuia } from "@/components/app/useAccionesGuia";
import { VistaPreviaGuia } from "@/components/app/VistaPreviaGuia";
import { appConfig } from "@/src/config/app.config";
import { formatoFecha, obtenerGuia } from "@/src/services/api";
import { useAuth } from "@/src/context/AuthContext";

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
  const { sesion, sesionCargada, permisos, config, verificando } = useAuth();
  const id = useSearchParams().get("id");
  const router = useRouter();
  const [guia, setGuia] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!sesionCargada || (!sesion && !verificando)) return;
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
  }, [id, sesionCargada, sesion, verificando]);

  // Guard de sesión (cliente): sin sesión activa se desvía al login.
  useEffect(() => {
    if (sesionCargada && !verificando && !sesion) router.replace(appConfig.routes.login);
  }, [sesionCargada, verificando, sesion, router]);

  const recargar = useCallback(async () => {
    try {
      setGuia(await obtenerGuia(id));
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  // Acciones compartidas con el panel: al eliminar se sale al panel porque
  // el documento ya no existe.
  const { rechazo, pedirAccion, ejecutarRechazo, cerrarRechazo } = useAccionesGuia({
    sesion,
    recargar: () => recargar(),
    navegar: (href) => router.push(href),
    alEliminar: () => router.push(appConfig.routes.home),
  });

  if (!sesionCargada || verificando || (!sesion && !error)) {
    return <PantallaCargando mensaje="Cargando la guía…" />;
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

  // La edición ya tiene un botón principal junto al encabezado; no repetirla
  // en la barra de acciones del documento.
  const acciones = accionesDisponibles(guia, permisos, sesion).filter(
    (a) => a.id !== "ver" && a.id !== "editar",
  );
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
            {guia.inhabilitada && <BadgeInhabilitada />}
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
            <ActionButton key={a.id} variant={variantBoton(a.variant)} onClick={() => pedirAccion(a, guia)}>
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
          onCancelar={cerrarRechazo}
        />
      )}
    </DashboardShell>
  );
}

export default function VerGuiaPage() {
  return (
    <Suspense fallback={<PantallaCargando mensaje="Cargando…" />}>
      <VisorGuia />
    </Suspense>
  );
}
