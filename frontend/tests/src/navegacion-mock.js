import { vi } from "vitest";

// Estado compartido de la navegación simulada. setup.js registra el mock de
// next/navigation apuntando a este objeto; helpers.jsx lo lee y reinicia.
export const navegacion = {
  push: vi.fn(),
  replace: vi.fn(),
  ruta: "/dashboard",
  search: "",
};
