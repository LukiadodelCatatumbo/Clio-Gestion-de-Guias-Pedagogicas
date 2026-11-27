import "@testing-library/jest-dom/vitest";
import { afterEach, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { navegacion } from "./navegacion-mock";

// ---------------------------------------------------------------------------
// Mocks de módulos de Next.js: deben registrarse en el setup (antes de que
// cualquier página importe next/navigation, cuyo useRouter real exige el
// runtime de App Router).
// ---------------------------------------------------------------------------

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: navegacion.push, replace: navegacion.replace, back: vi.fn() }),
  usePathname: () => navegacion.ruta,
  useSearchParams: () => new URLSearchParams(navegacion.search),
}));

vi.mock("next/image", () => ({
  default: ({ alt, src, ...rest }) => (
    <img alt={alt} src={typeof src === "string" ? src : undefined} {...rest} />
  ),
}));

// Las gráficas Nivo no aportan a las pruebas de lógica: stub ligero.
vi.mock("@/components/charts/DonutChart", () => ({
  default: () => <div data-testid="donut" />,
}));
vi.mock("@/components/charts/RankingBarChart", () => ({
  default: () => <div data-testid="ranking" />,
}));

// Cada test arranca sin sesión ni stubs residuales.
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
