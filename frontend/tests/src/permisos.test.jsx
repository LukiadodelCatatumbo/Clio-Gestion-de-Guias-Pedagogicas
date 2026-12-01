import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import DashboardPage from "@/app/dashboard/page";
import { renderPagina, llamadasNavegacion, ultimaConsultaLista } from "./helpers";
import { pagina } from "./backend-fake";

// ---------------------------------------------------------------------------
// Matriz de permisos por rol en las acciones de cada fila (misma semántica
// que la suite original).
// ---------------------------------------------------------------------------

describe("Botones según la matriz de permisos", () => {
  it("el instructor edita solo sus borradores, nunca elimina", async () => {
    const paginas = [
      pagina({ id: "pg-1", estado: "publicada" }),
      pagina({ id: "pg-9", titulo: "Borrador propio", estado: "borrador" }),
      pagina({
        id: "pg-3",
        titulo: "Redes y Conectividad",
        autor: "jpalacios",
        autorNombre: "Instructor Jorge Palacios",
        estado: "revision",
      }),
    ];
    renderPagina(DashboardPage, { usuario: "cmendoza", backend: { paginas } });

    expect(await screen.findByText("Borrador propio")).toBeInTheDocument();
    // Botones de fila: Ver en todas + Editar solo en el borrador propio.
    expect(screen.getAllByRole("button", { name: "Ver" })).toHaveLength(3);
    expect(screen.getAllByRole("button", { name: "Editar" })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Eliminar" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Nueva guía/ })).toBeInTheDocument();
  });

  it("el instructor ve Publicar en su guía aprobada por la coordinación", async () => {
    renderPagina(DashboardPage, {
      usuario: "cmendoza",
      backend: {
        paginas: [
          pagina({ id: "pg-9", titulo: "Guía aprobada", estado: "aprobada" }),
          pagina({
            id: "pg-3",
            titulo: "Redes y Conectividad",
            autor: "jpalacios",
            autorNombre: "Instructor Jorge Palacios",
            estado: "aprobada",
          }),
        ],
      },
    });

    expect(await screen.findByText("Guía aprobada")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Publicar" })).toHaveLength(1); // solo la propia
  });

  it("el coordinador no crea ni edita: aprueba, rechaza y devuelve", async () => {
    renderPagina(DashboardPage, { usuario: "coordinador" });

    expect(await screen.findByText("Redes y Conectividad")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Aprobar" })).toHaveLength(1); // pg-3 está en revisión
    expect(screen.getAllByRole("button", { name: "Rechazar" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Devolver" })).toHaveLength(1); // pg-1 publicada (pg-2 inhabilitada)
    expect(screen.queryByRole("button", { name: /Nueva guía/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Editar" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Eliminar" })).not.toBeInTheDocument();
  });

  it("el superadmin inhabilita y elimina, y no ve el botón de crear", async () => {
    renderPagina(DashboardPage, { usuario: "superadmin" });

    expect(await screen.findByText("Fundamentos de Programación")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Inhabilitar" })).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Habilitar" })).toBeInTheDocument(); // pg-2 está inhabilitada
    expect(screen.getAllByRole("button", { name: "Eliminar" })).toHaveLength(3);
    expect(screen.queryByRole("button", { name: /Nueva guía/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Editar" })).not.toBeInTheDocument();
  });

  it("Ver navega a la página de detalle completa y Nueva guía a la ruta de creación", async () => {
    renderPagina(DashboardPage, { usuario: "cmendoza" });

    expect(await screen.findByText("Fundamentos de Programación")).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole("button", { name: "Ver" })[0]);
    expect(llamadasNavegacion().push).toHaveBeenCalledWith("/guias/detalle/?id=pg-1");

    await userEvent.click(screen.getByRole("button", { name: /Nueva guía/ }));
    expect(llamadasNavegacion().push).toHaveBeenCalledWith("/guias/nueva");
  });
});

describe("Tabla del listado (ReusableTable Two-Tier)", () => {
  it("recupera todas las páginas del backend, no solo los primeros 100 registros", async () => {
    const { backend } = renderPagina(DashboardPage, {
      usuario: "coordinador",
      backend: { paginas: paginaLote(125) },
    });

    await waitFor(() => {
      expect(ultimaConsultaLista(backend).searchParams.get("page")).toBe("2");
    });
    expect(ultimaConsultaLista(backend).searchParams.get("limit")).toBe("100");
    expect(
      within(screen.getByRole("navigation", { name: "Paginación de tabla" })).getByText("125"),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Última página" }));
    expect(await screen.findByText("Guía de prueba 125")).toBeInTheDocument();
  });

  it("pagina en el cliente, filtra por estado y limpia los filtros", async () => {
    const { backend } = renderPagina(DashboardPage, {
      usuario: "coordinador",
      backend: { paginas: paginaLote(15) },
    });

    // El backend entrega hasta 100 guías por consulta; la paginación es del
    // cliente (10 filas por página).
    await waitFor(() => {
      const url = ultimaConsultaLista(backend);
      expect(url.searchParams.get("limit")).toBe("100");
    });
    const paginacion = await screen.findByRole("navigation", { name: "Paginación de tabla" });
    expect(within(paginacion).getByText(/1-10/)).toBeInTheDocument();

    await userEvent.click(within(paginacion).getByRole("button", { name: "Página siguiente" }));
    expect(within(paginacion).getByText(/11-15/)).toBeInTheDocument();
    expect(
      within(paginacion).getByRole("button", { name: "Página siguiente" }),
    ).toBeDisabled();

    // Filtro por estado en el encabezado Two-Tier.
    const filtroEstado = screen.getByRole("combobox", { name: "Filtrar por Estado" });
    await userEvent.selectOptions(filtroEstado, "publicada");
    expect(screen.getAllByRole("row").filter((f) => f.textContent.includes("Publicada")).length).toBeGreaterThanOrEqual(1);

    // Limpiar filtros restaura el listado completo.
    await userEvent.click(screen.getByRole("button", { name: /Limpiar filtros/ }));
    expect(within(screen.getByRole("navigation", { name: "Paginación de tabla" })).getByText(/1-10/)).toBeInTheDocument();
  });

  it("muestra el estado vacío accionable cuando no hay coincidencias", async () => {
    renderPagina(DashboardPage, { usuario: "coordinador" });
    expect(await screen.findByText("Fundamentos de Programación")).toBeInTheDocument();

    await userEvent.type(
      screen.getByRole("searchbox", { name: "Buscar en todos los registros" }),
      "zzz-sin-resultados",
    );
    expect(await screen.findByText(/Sin coincidencias con los filtros aplicados/)).toBeInTheDocument();
    // La tabla ofrece dos botones "Limpiar filtros" (toolbar y fila vacía);
    // ambos restauran el listado.
    const limpiar = screen.getAllByRole("button", { name: /Limpiar filtros/ });
    expect(limpiar.length).toBeGreaterThanOrEqual(1);
    await userEvent.click(limpiar[0]);
    expect(await screen.findByText("Fundamentos de Programación")).toBeInTheDocument();
  });

  it("muestra el comentario de la coordinación en la columna de devolución", async () => {
    renderPagina(DashboardPage, {
      usuario: "cmendoza",
      backend: {
        paginas: [
          pagina({ id: "pg-7", estado: "borrador", comentario: "Falta la rúbrica de evaluación" }),
        ],
      },
    });
    expect(await screen.findByText(/Falta la rúbrica de evaluación/)).toBeInTheDocument();
  });
});

function paginaLote(n) {
  const estados = ["publicada", "revision", "borrador"];
  return Array.from({ length: n }, (_, i) =>
    pagina({ id: `pg-x${i}`, titulo: `Guía de prueba ${i + 1}`, estado: estados[i % 3] }),
  );
}
