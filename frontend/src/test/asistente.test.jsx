import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import NuevaGuiaPage from "@/app/guias/nueva/page";
import EditarGuiaPage from "@/app/guias/editar/page";
import DetalleGuiaPage from "@/app/guias/detalle/page";
import { renderPagina, llamadasNavegacion } from "./helpers";
import { pagina } from "./backend-fake";

// ---------------------------------------------------------------------------
// Asistente por pasos (formato GFPI-F-135): identificación, un paso por
// momento, vista previa y guardado con el payload REST intacto.
// ---------------------------------------------------------------------------

// react-select en jsdom: clic en el control de Tema abre el menú (y enfoca su
// input); escribir con el teclado filtra y luego se elige la opción por clic.
async function elegirTema(textoOpcion) {
  // Espera al paso 1 visible: mientras /api/me verifica la sesión el asistente
  // muestra su skeleton y los selects aún no están montados.
  await screen.findByText(/Identificación de la guía/);
  // react-select: escribir sobre el input del control de Tema abre y filtra el
  // menú; Enter confirma la opción activa (jsdom no entrega bien el mousedown).
  const inputs = [...document.querySelectorAll('input[id^="react-select"]')];
  await userEvent.type(inputs[1], textoOpcion.slice(0, 12));
  await screen.getByRole("option", { name: textoOpcion });
  await userEvent.keyboard("{Enter}");
}

describe("Asistente por momentos (nueva guía)", () => {
  it("arma la guía por secciones: identificación, momentos y vista previa", async () => {
    const { backend } = renderPagina(NuevaGuiaPage, { usuario: "cmendoza", ruta: "/guias/nueva" });

    // Paso 1: identificación. El instructor responsable es solo su nombre.
    await elegirTema("Fundamentos de Programación");
    expect(screen.getByLabelText("Instructor responsable")).toHaveValue("Instructor Carlos Mendoza");
    await userEvent.type(screen.getByLabelText("Presentación"), "Guía de prueba automatizada.");
    await userEvent.type(screen.getByLabelText(/Etiquetas/), "prueba, calidad");
    await userEvent.click(screen.getByRole("button", { name: /Continuar/ }));

    // Un paso por momento pedagógico (los 4 base de /api/config).
    for (const texto of [
      "Actividades de reflexión inicial del tema.",
      "Actividades de contextualización del tema.",
      "Actividades de apropiación del tema.",
      "Actividades de transferencia al proyecto.",
    ]) {
      expect(screen.getByText(/Momento \d de 4/)).toBeInTheDocument();
      await userEvent.type(screen.getByLabelText(/Contenido del momento/), texto);
      await userEvent.click(screen.getByRole("button", { name: /Continuar/ }));
    }

    // Vista previa con la guía armada y la decisión final.
    expect(screen.getByText(/Guía de Aprendizaje/i)).toBeInTheDocument();
    expect(screen.getAllByText("3.1 Reflexión inicial").length).toBeGreaterThanOrEqual(1);
    await userEvent.click(screen.getByRole("button", { name: "Guardar como borrador" }));

    expect(await screen.findByText("Guía creada ✓")).toBeInTheDocument();
    const llamada = backend.fetchMock.mock.calls.find(
      ([ruta, op]) => ruta === "/api/paginas" && op?.method === "POST",
    );
    expect(llamada).toBeTruthy();
    const cuerpo = JSON.parse(llamada[1].body);
    expect(cuerpo.titulo).toBe("Fundamentos de Programación");
    expect(cuerpo.autor).toBe("cmendoza"); // el autor viaja como usuario, no como nombre
    expect(cuerpo.estado).toBe("borrador");
    expect(cuerpo.etiquetas).toEqual(["prueba", "calidad"]);
    expect(cuerpo.momentos).toHaveLength(4);
    expect(cuerpo.momentos[0]).toEqual({
      nombre: "Reflexión inicial",
      contenido: "Actividades de reflexión inicial del tema.",
    });
  });

  it("permite agregar momentos adicionales a los 4 base", async () => {
    renderPagina(NuevaGuiaPage, { usuario: "cmendoza", ruta: "/guias/nueva" });

    await elegirTema("Fundamentos de Programación");
    await userEvent.click(screen.getByRole("button", { name: /Continuar/ }));

    for (let i = 0; i < 4; i++) {
      await userEvent.type(screen.getByLabelText(/Contenido del momento/), `contenido ${i + 1}`);
      await userEvent.click(screen.getByRole("button", { name: /Continuar/ }));
    }
    await userEvent.click(screen.getByRole("button", { name: /Agregar momento/ }));
    await userEvent.type(screen.getByLabelText(/Nombre del momento/), "Evaluación y cierre");
    await userEvent.type(screen.getByLabelText(/Contenido del momento/), "cierre de la guía");
    await userEvent.click(screen.getByRole("button", { name: /Continuar/ }));

    expect(screen.getByText("3.5 Evaluación y cierre")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Guardar como borrador" }));
    expect(await screen.findByText("Guía creada ✓")).toBeInTheDocument();
  });

  it("exige el contenido de cada momento antes de continuar", async () => {
    renderPagina(NuevaGuiaPage, { usuario: "cmendoza", ruta: "/guias/nueva" });

    await elegirTema("Fundamentos de Programación");
    await userEvent.click(screen.getByRole("button", { name: /Continuar/ }));

    await userEvent.click(screen.getByRole("button", { name: /Continuar/ }));
    expect(await screen.findByText(/escribe el contenido de este momento/)).toBeInTheDocument();
    expect(screen.getByText(/Momento 1 de 4/)).toBeInTheDocument(); // no avanzó
  });

  it("avisa antes de descartar cambios sin guardar", async () => {
    renderPagina(NuevaGuiaPage, { usuario: "cmendoza", ruta: "/guias/nueva" });

    await elegirTema("Fundamentos de Programación");
    await userEvent.click(screen.getByRole("button", { name: /Cancelar/ }));

    const dialogo = await screen.findByRole("dialog");
    expect(dialogo).toHaveTextContent(/descartar los cambios/i);
    // Seguir editando mantiene el asistente abierto.
    await userEvent.click(screen.getByRole("button", { name: "Seguir editando" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText(/Identificación de la guía|Momento/)).toBeInTheDocument();
  });
});

describe("Editar guía existente", () => {
  it("guarda los cambios con PUT y el estado actual de la guía", async () => {
    const { backend } = renderPagina(EditarGuiaPage, {
      usuario: "cmendoza",
      ruta: "/guias/editar",
      search: "id=pg-1",
      backend: {
        paginas: [pagina({ id: "pg-1", estado: "borrador", etiquetas: ["bases de datos"] })],
      },
    });

    expect(await screen.findByText("Editar guía pedagógica")).toBeInTheDocument();
    // Paso 1: conserva el tema cargado y permite continuar sin cambios.
    await userEvent.click(screen.getByRole("button", { name: /Continuar/ }));
    for (let i = 0; i < 4; i++) {
      await userEvent.type(screen.getByLabelText(/Contenido del momento/), `cambio ${i + 1}`);
      await userEvent.click(screen.getByRole("button", { name: /Continuar/ }));
    }
    await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByText("Guía actualizada ✓")).toBeInTheDocument();
    const llamada = backend.fetchMock.mock.calls.find(
      ([ruta, op]) => ruta === "/api/paginas/pg-1" && op?.method === "PUT",
    );
    expect(llamada).toBeTruthy();
    const cuerpo = JSON.parse(llamada[1].body);
    expect(cuerpo.estado).toBe("borrador"); // conserva el estado al guardar cambios
    expect(cuerpo.momentos).toHaveLength(4);
  });

  it("redirige al panel si la guía no puede editarse con el rol activo", async () => {
    renderPagina(EditarGuiaPage, {
      usuario: "cmendoza",
      ruta: "/guias/editar",
      search: "id=pg-1",
      backend: {
        paginas: [pagina({ id: "pg-1", estado: "publicada", autor: "jpalacios" })],
      },
    });

    await waitFor(() =>
      expect(llamadasNavegacion().replace).toHaveBeenCalledWith("/guias/detalle/?id=pg-1"),
    );
  });
});

describe("Visor de guía (página de detalle)", () => {
  const conMomentos = pagina({
    id: "pg-3",
    titulo: "Redes y Conectividad",
    estado: "revision",
    autor: "jpalacios",
    autorNombre: "Instructor Jorge Palacios",
    momentos: [
      { nombre: "Reflexión inicial", contenido: "Actividades de saberes previos." },
      { nombre: "Contextualización", contenido: "Actividades de conocimiento necesario." },
    ],
  });

  it("muestra el documento GFPI-F-135 completo para cualquier rol", async () => {
    renderPagina(DetalleGuiaPage, { usuario: "coordinador", ruta: "/guias/detalle", search: "id=pg-3", backend: { paginas: [conMomentos] } });

    expect(await screen.findByRole("heading", { level: 1, name: "Redes y Conectividad" })).toBeInTheDocument();
    expect(screen.getAllByText("3.1 Reflexión inicial").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("3.2 Contextualización").length).toBeGreaterThanOrEqual(1);
    // El instructor responsable es el autor de la guía, no quien la consulta.
    expect(screen.getAllByText("Instructor Jorge Palacios").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("button", { name: "Descargar PDF" })).toBeInTheDocument();
  });

  it("Descargar PDF invoca la impresión del navegador una sola vez", async () => {
    const imprimir = vi.fn();
    vi.stubGlobal("print", imprimir);
    renderPagina(DetalleGuiaPage, { usuario: "coordinador", ruta: "/guias/detalle", search: "id=pg-3", backend: { paginas: [conMomentos] } });

    await screen.findByRole("heading", { level: 1, name: "Redes y Conectividad" });
    await userEvent.click(screen.getByRole("button", { name: "Descargar PDF" }));
    expect(imprimir).toHaveBeenCalledTimes(1);
  });

  it("muestra el comentario de la coordinación en las guías devueltas", async () => {
    renderPagina(DetalleGuiaPage, {
      usuario: "cmendoza",
      ruta: "/guias/detalle",
      search: "id=pg-7",
      backend: {
        paginas: [
          pagina({
            id: "pg-7",
            estado: "borrador",
            comentario: "Falta la rúbrica de evaluación",
            momentos: [{ nombre: "Reflexión inicial", contenido: "Actividades iniciales." }],
          }),
        ],
      },
    });

    expect(await screen.findByText(/Devuelta por la coordinación/)).toBeInTheDocument();
    expect(screen.getByText(/Falta la rúbrica de evaluación/)).toBeInTheDocument();
    expect(screen.getAllByText("3.1 Reflexión inicial").length).toBeGreaterThanOrEqual(1);
  });

  it("ofrece el mensaje de error accionable si la guía no existe", async () => {
    renderPagina(DetalleGuiaPage, { usuario: "coordinador", ruta: "/guias/detalle", search: "id=no-existe" });

    expect(await screen.findByText(/No se pudo cargar la guía/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Volver al panel/ })).toBeInTheDocument();
  });
});

