import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import LoginPage from "@/app/login/page";
import DashboardPage from "@/app/dashboard/page";
import { renderPagina, llamadasNavegacion } from "./helpers";

// ---------------------------------------------------------------------------
// Login: cuentas demo, error de credenciales, visibilidad de la clave e
// ingreso exitoso hacia el panel.
// ---------------------------------------------------------------------------

describe("Login", () => {
  it("muestra las cuentas de demostración con la clave compartida", async () => {
    renderPagina(LoginPage, { usuario: null, ruta: "/login" });
    expect(await screen.findByText("cmendoza")).toBeInTheDocument();
    expect(screen.getByText("sena2026")).toBeInTheDocument();
    expect(screen.getByText(/Coordinación Académica/)).toBeInTheDocument();
  });

  it("muestra un error con credenciales incorrectas", async () => {
    renderPagina(LoginPage, { usuario: null, ruta: "/login", backend: { claveFallida: true } });
    const usuario = await screen.findByLabelText(/^Usuario/);
    const clave = screen.getByLabelText(/^Contraseña/);
    await userEvent.type(usuario, "coordinador");
    await userEvent.type(clave, "clave-mala");
    await userEvent.click(screen.getByRole("button", { name: "Ingresar" }));
    expect(await screen.findByText(/usuario o contraseña incorrectos/)).toBeInTheDocument();
  });

  it("muestra un mensaje accionable si el backend no responde", async () => {
    renderPagina(LoginPage, { usuario: null, ruta: "/login" });
    const usuario = await screen.findByLabelText(/^Usuario/);
    // Fallo de red puro (backend caído): el fetch rechaza sin respuesta HTTP.
    // Se instala tras montar la página para pisar el backend fake.
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))));
    await userEvent.type(usuario, "coordinador");
    await userEvent.type(screen.getByLabelText(/^Contraseña/), "sena2026");
    await userEvent.click(screen.getByRole("button", { name: "Ingresar" }));
    expect(
      await screen.findByText(/No se pudo conectar con el servidor/),
    ).toBeInTheDocument();
    expect(screen.getByText(/Verifica que el backend esté corriendo/)).toBeInTheDocument();
  });

  it("alterna la visibilidad de la contraseña con el botón del ojo", async () => {
    renderPagina(LoginPage, { usuario: null, ruta: "/login" });
    const clave = await screen.findByLabelText(/^Contraseña/);
    expect(clave).toHaveAttribute("type", "password");

    await userEvent.type(clave, "sena2026");
    await userEvent.click(screen.getByRole("button", { name: "Mostrar contraseña" }));
    expect(clave).toHaveAttribute("type", "text");
    expect(clave).toHaveValue("sena2026");

    await userEvent.click(screen.getByRole("button", { name: "Ocultar contraseña" }));
    expect(clave).toHaveAttribute("type", "password");
  });

  it("al ingresar redirige al panel con la sesión guardada en localStorage", async () => {
    renderPagina(LoginPage, { usuario: null, ruta: "/login" });
    await userEvent.type(await screen.findByLabelText(/^Usuario/), "cmendoza");
    await userEvent.type(screen.getByLabelText(/^Contraseña/), "sena2026");
    await userEvent.click(screen.getByRole("button", { name: "Ingresar" }));

    await waitFor(() => expect(llamadasNavegacion().replace).toHaveBeenCalledWith("/dashboard"));
    expect(JSON.parse(localStorage.getItem("sesion")).usuario).toBe("cmendoza");
    expect(JSON.parse(localStorage.getItem("sesion")).token).toBe("tok-cmendoza");
  });

  it("con sesión activa el login desvía al panel sin volver a pedir credenciales", async () => {
    renderPagina(LoginPage, { usuario: "cmendoza", ruta: "/login" });
    await waitFor(() => expect(llamadasNavegacion().replace).toHaveBeenCalledWith("/dashboard"));
    expect(screen.queryByLabelText("Usuario")).not.toBeInTheDocument();
  });
});

describe("Cierre de sesión", () => {
  it("pide confirmación en el diálogo ADR-0001 antes de cerrar la sesión", async () => {
    const { backend } = renderPagina(DashboardPage, { usuario: "coordinador" });
    expect(await screen.findByText("Total de guías")).toBeInTheDocument();

    // Abrir el menú de perfil y pedir el cierre: diálogo normativo, no el
    // confirm() nativo del navegador.
    await userEvent.click(screen.getByRole("button", { name: "Menú de perfil de usuario" }));
    await userEvent.click(screen.getByRole("menuitem", { name: /Cerrar Sesión/ }));
    const dialogo = screen.getByRole("dialog");
    expect(dialogo).toHaveTextContent("Cerrar sesión");

    // Cancelar: la sesión sigue activa y no se llama al logout del servidor.
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.getByText("Total de guías")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // Aceptar: vuelve al login y el backend recibió POST /api/logout.
    await userEvent.click(screen.getByRole("button", { name: "Menú de perfil de usuario" }));
    await userEvent.click(screen.getByRole("menuitem", { name: /Cerrar Sesión/ }));
    await userEvent.click(await screen.findByRole("button", { name: "Cerrar sesión" }));
    await waitFor(() => expect(llamadasNavegacion().replace).toHaveBeenCalledWith("/login"));
    const llamadasLogout = backend.fetchMock.mock.calls.filter(([ruta]) => ruta === "/api/logout");
    expect(llamadasLogout).toHaveLength(1);
  });

  it("descarta la sesión guardada si GET /api/me responde 401", async () => {
    // Sesión sembrada con un token que el servidor NO reconoce: al montar, el
    // refresco de permisos responde 401 y AuthContext descarta la sesión.
    localStorage.setItem(
      "sesion",
      JSON.stringify({
        token: "tok-invalido",
        usuario: "coordinador",
        nombre: "Coordinación Académica",
        rol: "coordinador",
        permisos: { aprobar: true, auditoria: true },
      }),
    );
    renderPagina(DashboardPage, { usuario: null, ruta: "/dashboard" });
    await waitFor(() => expect(localStorage.getItem("sesion")).toBeNull());
    expect(llamadasNavegacion().replace).toHaveBeenCalledWith("/login");
  });
});
