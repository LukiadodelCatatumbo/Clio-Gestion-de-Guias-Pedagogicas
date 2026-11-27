"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { PageHeading } from "@/components/common/PageHeading";
import { useToast } from "@/components/providers/ToastProvider";
import { AsistenteGuia } from "@/components/app/AsistenteGuia";
import { puedeEditar } from "@/components/app/accionesGuia";
import { appConfig } from "@/src/config/app.config";
import { useAuth } from "@/src/context/AuthContext";
import { editarGuia, obtenerGuia } from "@/src/services/api";

// Ruta de página completa para editar una guía (/guias/editar/?id=…). El PUT
// conserva el contrato REST intacto; el guard redirige si el rol no puede
// editar esta guía (mismo criterio de visibilidad del botón original).
// Con export estático el identificador viaja por query string.
function EditorGuia() {
  const { sesion, permisos, config, catalogo, verificando } = useAuth();
  const id = useSearchParams().get("id");
  const router = useRouter();
  const { toast } = useToast();
  const [guia, setGuia] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [noEncontrada, setNoEncontrada] = useState(false);

  useEffect(() => {
    if (!sesion && !verificando) return;
    if (!id) {
      setNoEncontrada(true);
      setCargando(false);
      return;
    }
    let vigente = true;
    setCargando(true);
    obtenerGuia(id)
      .then((data) => {
        if (vigente) setGuia(data);
      })
      .catch(() => {
        if (vigente) setNoEncontrada(true);
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });
    return () => {
      vigente = false;
    };
  }, [id, sesion, verificando]);

  useEffect(() => {
    if (verificando || !sesion || cargando) return;
    if (noEncontrada || !guia || !puedeEditar(guia, permisos, sesion)) {
      router.replace(
        guia ? `/guias/detalle/?id=${guia.id}` : appConfig.routes.home,
      );
    }
  }, [verificando, sesion, cargando, noEncontrada, guia, permisos, router]);

  const alGuardar = useCallback(
    async (datos) => {
      await editarGuia(guia.id, datos, sesion.token);
      toast({ title: "Listo", message: "Guía actualizada ✓", variant: "success" });
      router.push(appConfig.routes.home);
    },
    [guia, sesion, toast, router],
  );

  const alCerrar = useCallback(() => {
    router.push(guia ? `/guias/detalle/?id=${guia.id}` : appConfig.routes.home);
  }, [guia, router]);

  if (verificando || !sesion || cargando || !guia) {
    return (
      <div className="min-h-screen grid place-items-center bg-slate-50 dark:bg-slate-950">
        <Loader2 className="size-8 animate-spin text-[#39A900]" aria-hidden="true" />
        <span className="sr-only">Cargando la guía…</span>
      </div>
    );
  }

  return (
    <DashboardShell>
      <PageHeading
        breadcrumb={[
          { label: "Inicio", href: "/dashboard" },
          { label: "Guías pedagógicas", href: "/dashboard" },
          { label: guia.titulo, href: `/guias/detalle/?id=${guia.id}` },
          { label: "Editar" },
        ]}
        title="Editar guía pedagógica"
        subtitle={`${guia.titulo} · ${guia.programa}`}
      />
      <AsistenteGuia
        inicial={{ ...guia, etiquetas: guia.etiquetas?.join(", ") }}
        catalogo={catalogo}
        sesion={sesion}
        config={config}
        onGuardar={alGuardar}
        onCerrar={alCerrar}
      />
    </DashboardShell>
  );
}

export default function EditarGuiaPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen grid place-items-center bg-slate-50 dark:bg-slate-950">
          <Loader2 className="size-8 animate-spin text-[#39A900]" aria-hidden="true" />
          <span className="sr-only">Cargando…</span>
        </div>
      }
    >
      <EditorGuia />
    </Suspense>
  );
}
