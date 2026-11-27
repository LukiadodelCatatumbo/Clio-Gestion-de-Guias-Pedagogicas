import React from "react";
import { render } from "@testing-library/react";
import { vi } from "vitest";
import { AuthProvider } from "@/src/context/AuthContext";
import { ConfirmProvider } from "@/components/providers/ConfirmProvider";
import { ToastProvider } from "@/components/providers/ToastProvider";
import { montarBackend, PERMISOS, USUARIOS } from "./backend-fake";
import { navegacion } from "./navegacion-mock";

// ---------------------------------------------------------------------------
// Helpers de montaje: páginas envueltas en los providers del layout, backend
// fake sobre fetch mockeado y navegación simulada (ver setup.jsx).
// ---------------------------------------------------------------------------

export function reiniciarNavegacion({ ruta = "/dashboard", search = "" } = {}) {
  navegacion.push.mockClear();
  navegacion.replace.mockClear();
  navegacion.ruta = ruta;
  navegacion.search = search;
}

export function llamadasNavegacion() {
  return { push: navegacion.push, replace: navegacion.replace };
}

// Monta una página con los providers del layout (Auth, Confirm, Toast).
// Si `usuario` es null renderiza sin sesión (login).
export function renderPagina(
  Page,
  { usuario = null, ruta = "/dashboard", search = "", backend: opcionesBackend } = {},
) {
  const backend = montarBackend(opcionesBackend ?? {});
  reiniciarNavegacion({ ruta, search });
  if (usuario) {
    const u = USUARIOS[usuario];
    const token = `tok-${usuario}`;
    backend.sesiones.set(token, usuario);
    localStorage.setItem(
      "sesion",
      JSON.stringify({ token, usuario, nombre: u.nombre, rol: u.rol, permisos: PERMISOS[u.rol] }),
    );
  }
  vi.stubGlobal("fetch", backend.fetchMock);
  const vista = render(
    <AuthProvider>
      <ConfirmProvider>
        <ToastProvider>
          <Page />
        </ToastProvider>
      </ConfirmProvider>
    </AuthProvider>,
  );
  return { backend, ...vista };
}

export function ultimaConsultaLista(backend) {
  const llamadas = backend.fetchMock.mock.calls.filter(
    ([ruta, op]) => ruta?.startsWith("/api/paginas") && (op?.method ?? "GET") === "GET",
  );
  return new URL(llamadas.at(-1)[0], "http://localhost");
}

export function ultimaConsultaAuditoria(backend) {
  const llamadas = backend.fetchMock.mock.calls.filter(([ruta]) => ruta?.startsWith("/api/auditoria"));
  return new URL(llamadas.at(-1)[0], "http://localhost");
}
