"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";
const isBrowser = typeof window !== "undefined" && typeof window.matchMedia === "function";

/**
 * @param {() => void} onStoreChange
 * @returns {() => void}
 */
function subscribe(onStoreChange) {
  if (!isBrowser) return () => {};

  const mediaQueryList = window.matchMedia(QUERY);
  mediaQueryList.addEventListener("change", onStoreChange);

  return () => mediaQueryList.removeEventListener("change", onStoreChange);
}

function getSnapshot() {
  if (!isBrowser) return false;
  return window.matchMedia(QUERY).matches;
}

function getServerSnapshot() {
  return false;
}

/**
 * ¿La persona usuaria pidió reducir el movimiento? Se usa para apagar la
 * animación de Nivo, que de otro modo ignora la preferencia del sistema.
 * @returns {boolean}
 */
export default function usePrefersReducedMotion() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
