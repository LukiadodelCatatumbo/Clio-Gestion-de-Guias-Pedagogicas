"use client";

import { useMemo, useSyncExternalStore } from "react";

import { CHART_THEMES } from "./chartTheme";

const isBrowser = typeof document !== "undefined";

/**
 * El tema de la app se aplica con la clase `dark` en `documentElement`
 * (`components/layout/OlympoHeader.jsx`). Nos suscribimos al atributo `class`
 * con `MutationObserver` en vez de sincronizar estado con un efecto, que es la
 * regla de AGENTS §4.1.
 * @param {() => void} onStoreChange
 * @returns {() => void}
 */
function subscribeToDocumentClass(onStoreChange) {
  if (!isBrowser || typeof MutationObserver === "undefined") return () => {};

  const observer = new MutationObserver(onStoreChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "style"],
  });

  return () => observer.disconnect();
}

// Snapshot primitivo "dark|tamañoRaíz" para que useSyncExternalStore sea estable.
function getDocumentSnapshot() {
  if (!isBrowser) return "light|16";
  const root = document.documentElement;
  const px = parseFloat(getComputedStyle(root).fontSize) || 16;
  return `${root.classList.contains("dark") ? "dark" : "light"}|${px}`;
}

function getServerSnapshot() {
  return "light|16";
}

// "Tamaño de Tipografía": escala recursivamente todos los `fontSize` numéricos del tema (SVG no hereda rem).
function scaleFontSizes(node, k) {
  if (Array.isArray(node)) return node.map((n) => scaleFontSizes(n, k));
  if (node && typeof node === "object") {
    return Object.fromEntries(
      Object.entries(node).map(([key, v]) => [
        key,
        key === "fontSize" && typeof v === "number" ? Math.round(v * k * 10) / 10 : scaleFontSizes(v, k),
      ]),
    );
  }
  return node;
}

/**
 * Tema de Nivo que sigue el modo claro/oscuro de la aplicación.
 * @returns {object} objeto `theme` listo para pasar a un componente de Nivo
 */
export default function useChartTheme() {
  const snapshot = useSyncExternalStore(
    subscribeToDocumentClass,
    getDocumentSnapshot,
    getServerSnapshot,
  );

  return useMemo(() => {
    const [mode, px] = snapshot.split("|");
    const base = mode === "dark" ? CHART_THEMES.dark : CHART_THEMES.light;
    return scaleFontSizes(base, parseFloat(px) / 16);
  }, [snapshot]);
}
