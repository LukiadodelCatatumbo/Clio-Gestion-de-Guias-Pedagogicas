/**
 * Tokens de visualización — fuente única de color, altura y formato para todas
 * las gráficas Nivo del proyecto.
 *
 * La paleta se deriva de `docs/COLORS.md`: la regla de un solo verde
 * institucional (`#39A900`) abre la serie categórica y ningún otro paso de la
 * escala es verde. Las paletas por defecto de Nivo (rainbow) están prohibidas
 * porque rompen esa regla.
 */

/** Valor mostrado cuando una métrica no tiene dato disponible. */
export const CHART_EMPTY_VALUE = "—";

/**
 * Serie categórica. El índice 0 es el verde institucional (serie principal);
 * los siguientes son tonos distinguibles entre sí y de los estados semánticos.
 */
export const CHART_SERIES = [
  "#39A900", // --primary, verde institucional
  "#D97706", // --color-warning
  "#7C3AED", // violeta
  "#DB2777", // rosa
  "#2563EB", // --color-info
  "#475569", // slate-600, cierre neutro
];

/**
 * Escala secuencial para heatmaps y densidades. Va de superficie a verde
 * primario y cierra en `--primary-hover`, que es el tono oscuro oficial.
 */
// CHART_SEQUENTIAL, seriesColor y hasChartValue son capacidades del kit de
// gráficas del estándar sin consumidor en el piloto (solo Donut y Ranking
// las usan); se conservan para no desviar la plantilla institucional.
export const CHART_SEQUENTIAL = [
  "#F4FAEC",
  "#D7EDBB",
  "#A9DA7A",
  "#7CC63F",
  "#39A900",
  "#2D8500",
];

/** Superficies y trazos del tema, por modo. Valores oficiales de `globals.css`. */
export const CHART_SURFACES = {
  light: {
    text: "#0F172A",
    mutedText: "#64748B",
    grid: "#E2E8F0",
    border: "#CBD5E1",
    card: "#FFFFFF",
    tooltipShadow: "0 10px 15px -3px rgb(15 23 42 / 0.12)",
  },
  dark: {
    text: "#F1F5F9",
    mutedText: "#94A3B8",
    grid: "#334155",
    border: "#475569",
    card: "#1E293B",
    tooltipShadow: "0 10px 15px -3px rgb(0 0 0 / 0.45)",
  },
};

/** Alturas estándar del área de dibujo, en píxeles. */
export const CHART_HEIGHTS = { sm: 180, md: 260, lg: 340, xl: 420 };

/** Familia tipográfica de las gráficas: la misma del resto de la UI. */
export const CHART_FONT_FAMILY = "'Inter', system-ui, sans-serif";

/** Preset de animación de Nivo; se desactiva con `prefers-reduced-motion`. */
export const CHART_MOTION_CONFIG = "gentle";

/**
 * Lista vacía compartida. Un default `= []` en props crea una identidad nueva
 * en cada render y rompe la memoización; por eso los wrappers y las
 * implementaciones usan esta constante como valor por defecto.
 */
export const EMPTY_CHART_LIST = [];

/**
 * Procedencia del dato. Define la etiqueta del badge que pinta `ChartFrame`,
 * para que un dato de ejemplo nunca se confunda con uno real.
 */
export const CHART_SOURCE_BADGES = {
  remote: {
    label: "Datos reales",
    description: "Proviene del servicio de analítica.",
    className:
      "bg-[#39A900]/10 text-[#2D8500] ring-[#39A900]/25 dark:text-[#86EFAC]",
  },
  derived: {
    label: "Calculado en cliente",
    description: "Se calcula sobre los registros ya cargados en la vista.",
    className:
      "bg-cyan-500/10 text-cyan-800 ring-cyan-500/25 dark:text-cyan-300",
  },
  seed: {
    label: "Datos de ejemplo",
    description: "Dato quemado mientras el servicio real no existe.",
    className:
      "bg-[#D97706]/10 text-[#B45309] ring-[#D97706]/25 dark:text-[#FCD34D]",
  },
  unavailable: {
    label: "Sin datos",
    description: "El servicio no devolvió información para esta métrica.",
    className:
      "bg-slate-100 text-slate-600 ring-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700",
  },
};

const CHART_NUMBER_FORMATTER = new Intl.NumberFormat("es-CO", {
  maximumFractionDigits: 1,
});

/**
 * Color de la serie en la posición `index`, ciclando sobre `CHART_SERIES`.
 * @param {number} index
 * @returns {string}
 */
export function seriesColor(index) {
  if (!Number.isFinite(index) || index < 0) return CHART_SERIES[0];
  return CHART_SERIES[index % CHART_SERIES.length];
}

/**
 * Normaliza el valor de una métrica para mostrarlo: números con separador de
 * miles es-CO, textos tal cual y `—` cuando no hay dato.
 * @param {unknown} value
 * @returns {string}
 */
export function formatChartValue(value) {
  if (value === null || value === undefined || value === "") {
    return CHART_EMPTY_VALUE;
  }
  if (typeof value === "number") {
    return Number.isFinite(value)
      ? CHART_NUMBER_FORMATTER.format(value)
      : CHART_EMPTY_VALUE;
  }
  if (typeof value === "bigint") return CHART_NUMBER_FORMATTER.format(value);
  return String(value);
}

/**
 * ¿El valor representa un dato presente? Base común para tiles y ejes.
 * @param {unknown} value
 * @returns {boolean}
 */
export function hasChartValue(value) {
  if (value === null || value === undefined || value === "") return false;
  if (typeof value === "number") return Number.isFinite(value);
  return true;
}
