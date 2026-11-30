"use client";

import { useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { PageHeading } from "@/components/common/PageHeading";
import { PantallaCargando } from "@/components/common/PantallaCargando";
import { useToast } from "@/components/providers/ToastProvider";
import { AsistenteGuia } from "@/components/app/AsistenteGuia";
import { appConfig } from "@/src/config/app.config";
import { useAuth } from "@/src/context/AuthContext";
import { crearGuia } from "@/src/services/api";

// Ruta de página completa para crear una guía (AP-MIG-07: la creación tiene
// URL propia, no es un modal). El guardado POST /api/paginas conserva el
// contrato REST intacto.
export default function NuevaGuiaPage() {
  const { sesion, sesionCargada, permisos, config, catalogo, verificando } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  // Guard de sesión (cliente): sin sesión se desvía al login (igual que el
  // resto de páginas); con sesión pero sin permiso de crear, al panel.
  useEffect(() => {
    if (!sesionCargada || verificando) return;
    if (!sesion) {
      router.replace(appConfig.routes.login);
      return;
    }
    if (!permisos.crear) router.replace(appConfig.routes.home);
  }, [sesionCargada, verificando, sesion, permisos, router]);

  const alGuardar = useCallback(
    async (datos) => {
      await crearGuia(datos, sesion.token);
      toast({ title: "Listo", message: "Guía creada", variant: "success" });
      router.push(appConfig.routes.home);
    },
    [sesion, toast, router],
  );

  const alCerrar = useCallback(() => router.push(appConfig.routes.home), [router]);

  if (!sesionCargada || verificando || !sesion || !permisos.crear) {
    return <PantallaCargando mensaje="Cargando…" />;
  }

  return (
    <DashboardShell>
      <PageHeading
        navHref="/guias/nueva"
        title="Nueva guía pedagógica"
        subtitle="Asistente por pasos con el formato GFPI-F-135: identificación, momentos pedagógicos y vista previa"
      />
      <AsistenteGuia
        inicial={null}
        catalogo={catalogo}
        sesion={sesion}
        config={config}
        onGuardar={alGuardar}
        onCerrar={alCerrar}
      />
    </DashboardShell>
  );
}
