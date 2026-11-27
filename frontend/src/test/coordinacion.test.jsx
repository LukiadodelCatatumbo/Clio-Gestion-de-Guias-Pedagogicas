import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import DashboardPage from "@/app/dashboard/page";
import AuditoriaPage from "@/app/auditoria/page";
import { renderPagina, ultimaConsultaAuditoria, llamadasNavegacion } from "./helpers";
import { generarRegistros } from "./backend-fake";

// ---------------------------------------------------------------------------
// Revisión de la coordinación: rechazo con comentario obligatorio, aprobación
// con ADR-0001 y publicación del instructor.
// ---------------------------------------------------------------------------

describe("Revisión de la coordinación", () => {
  it("rechaza una guía en revisión con comentario obligatorio", async () => {
    const { backend } = renderPagina(DashboardPage, { usuario: "coordinador" });

    await screen.findByText("Redes y Conectividad");
    await userEvent.click(screen.getByRole("button", { name: "Rechazar" }));

    const dialogo = screen.getByRole("dialog");
    expect(dialogo).toHaveTextContent("volverá a Borrador");
    // Sin comentario no se puede rechazar.
    await userEvent.click(within(dialogo).getByRole("button", { name: "Rechazar" }));
    expect(within(dialogo).getByText(/comentario de rechazo es obligatorio/)).toBeInTheDocument();

    await userEvent.type(
      within(dialogo).getByLabelText(/Comentario para el instructor/),
      "Falta la rúbrica de evaluación",
    );
    await userEvent.click(within(dialogo).getByRole("button", { name: "Rechazar" }));

    expect(
      await screen.findByText("Guía devuelta al borrador con tu comentario"),
    ).toBeInTheDocument();
    const llamada = backend.fetchMock.mock.calls.find(
      ([ruta, op]) => ruta === "/api/paginas/pg-3/devolver" && op?.method === "POST",
    );
    expect(JSON.parse(llamada[1].body)).toEqual({ comentario: "Falta la rúbrica de evaluación" });
    // El listado recargado muestra la guía en borrador con el comentario de
    // la coordinación en la columna de devolución.
    expect(await screen.findByText(/Falta la rúbrica de evaluación/)).toBeInTheDocument();
  });

  it("aprueba una guía en revisión tras la confirmación ADR-0001", async () => {
    const { backend } = renderPagina(DashboardPage, { usuario: "coordinador" });

    await screen.findByText("Redes y Conectividad");
    await userEvent.click(screen.getByRole("button", { name: "Aprobar" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Aprobar" }));

    expect(await screen.findByText(/Guía aprobada ✓/)).toBeInTheDocument();
    const llamada = backend.fetchMock.mock.calls.find(
      ([ruta, op]) => ruta === "/api/paginas/pg-3/aprobar" && op?.method === "POST",
    );
    expect(llamada).toBeTruthy();
  });

  it("el instructor publica su guía aprobada tras confirmar", async () => {
    const { backend } = renderPagina(DashboardPage, {
      usuario: "cmendoza",
      backend: {
        paginas: [paginaAprobadaPropia()],
      },
    });

    await screen.findByText("Guía aprobada");
    await userEvent.click(screen.getByRole("button", { name: "Publicar" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Publicar" }));

    expect(await screen.findByText("Guía publicada ✓")).toBeInTheDocument();
    const llamada = backend.fetchMock.mock.calls.find(
      ([ruta, op]) => ruta === "/api/paginas/pg-9/publicar" && op?.method === "POST",
    );
    expect(llamada).toBeTruthy();
  });

  it("el superadmin elimina con confirmación explícita y el toast desaparece solo", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { backend } = renderPagina(DashboardPage, { usuario: "superadmin" });

      await screen.findByText("Fundamentos de Programación");
      await userEvent.click(screen.getAllByRole("button", { name: "Eliminar" })[0]);

      const dialogo = screen.getByRole("dialog");
      expect(dialogo).toHaveTextContent("Esta acción no se puede deshacer");
      await userEvent.click(within(dialogo).getByRole("button", { name: "Eliminar" }));

      expect(await screen.findByText("Guía eliminada")).toBeInTheDocument();
      const llamadasDelete = backend.fetchMock.mock.calls.filter(
        ([ruta, op]) => ruta === "/api/paginas/pg-1" && op?.method === "DELETE",
      );
      expect(llamadasDelete).toHaveLength(1);
      // El toast del ToastProvider se disuelve a los 5 segundos.
      await vi.advanceTimersByTimeAsync(5200);
      await waitFor(() => expect(screen.queryByText("Guía eliminada")).not.toBeInTheDocument());
    } finally {
      vi.useRealTimers();
    }
  });
});

// ---------------------------------------------------------------------------
// Registro de auditoría como página con guard de permiso.
// ---------------------------------------------------------------------------

describe("Panel de auditoría", () => {
  it("el instructor es desviado al panel por el guard de permiso", async () => {
    renderPagina(AuditoriaPage, { usuario: "cmendoza", ruta: "/auditoria" });

    await waitFor(() => expect(llamadasNavegacion().replace).toHaveBeenCalledWith("/dashboard"));
    expect(screen.queryByText("Registro de auditoría")).not.toBeInTheDocument();
  });

  it("el coordinador ve el flujo de guías sin eventos de sesión", async () => {
    renderPagina(AuditoriaPage, { usuario: "coordinador", ruta: "/auditoria" });

    // La primera carga llega tras el debounce; el registro más reciente va
    // primero y cada acción usa la etiqueta del catálogo de /api/config. El
    // servidor oculta los eventos de sesión a quien no es superadmin, así que
    // el más reciente visible es la publicación.
    const filas = await screen.findAllByRole("listitem");
    expect(filas[0]).toHaveTextContent("Publicó una guía");
    expect(filas[0]).toHaveTextContent("cmendoza");
    const textos = filas.map((f) => f.textContent);
    expect(textos.some((t) => t.includes("Creó una guía"))).toBe(true);
    expect(textos.some((t) => t.includes("Fundamentos de Programación"))).toBe(true);
    // El servidor no envía eventos de sesión a la coordinación y el filtro
    // tampoco los ofrece.
    expect(screen.queryByRole("option", { name: "Inició sesión" })).not.toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Login fallido" })).not.toBeInTheDocument();
  });

  it("el superadmin ve además los eventos de sesión del registro", async () => {
    renderPagina(AuditoriaPage, { usuario: "superadmin", ruta: "/auditoria" });

    const filas = await screen.findAllByRole("listitem");
    expect(filas[0]).toHaveTextContent("Login fallido");
    expect(filas[0]).toHaveTextContent("jpalacios");
    expect(screen.getByRole("option", { name: "Inició sesión" })).toBeInTheDocument();
  });

  it("filtra por acción y vuelve a la primera página", async () => {
    const { backend } = renderPagina(AuditoriaPage, { usuario: "coordinador", ruta: "/auditoria" });

    await screen.findAllByRole("listitem");
    await userEvent.selectOptions(screen.getByLabelText("Filtrar por acción"), "crear");

    // La petición sale tras el debounce con el filtro y la página reiniciada.
    await waitFor(() => {
      const url = ultimaConsultaAuditoria(backend);
      expect(url.searchParams.get("accion")).toBe("crear");
      expect(url.searchParams.get("page")).toBe("1");
    });
    const filas = await waitFor(() => {
      const lista = screen.getAllByRole("listitem");
      expect(lista).toHaveLength(1);
      return lista;
    });
    expect(filas[0]).toHaveTextContent("Creó una guía");
    expect(filas[0]).toHaveTextContent("cmendoza");
  });

  it("pagina el registro con Anterior/Siguiente", async () => {
    const { backend } = renderPagina(AuditoriaPage, {
      usuario: "coordinador",
      ruta: "/auditoria",
      backend: { auditoria: generarRegistros(15) },
    });

    expect(await screen.findByText(/Página 1 de 2 · 15 registros/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Página siguiente" }));
    await waitFor(() => expect(ultimaConsultaAuditoria(backend).searchParams.get("page")).toBe("2"));
    expect(await screen.findByText(/Página 2 de 2/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Página siguiente" })).toBeDisabled();
  });
});

function paginaAprobadaPropia() {
  return {
    id: "pg-9",
    titulo: "Guía aprobada",
    descripcion: "Una guía de ejemplo",
    programa: "ADSO",
    autor: "cmendoza",
    autorNombre: "Instructor Carlos Mendoza",
    estado: "aprobada",
    etiquetas: [],
    momentos: [],
    comentario: "",
    inhabilitada: false,
  };
}
