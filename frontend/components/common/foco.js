/**
 * Utilidades de accesibilidad compartidas por los paneles modales
 * (AccessibleDialog y el drawer del widget de accesibilidad): selección de
 * elementos enfocables y ciclado de Tab en los bordes del panel (trampa de
 * foco). Antes esta lógica vivía duplicada en ambos componentes.
 */
const SELECTOR_FOCOS =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function focosDe(panel) {
  if (!panel) return [];
  return Array.from(panel.querySelectorAll(SELECTOR_FOCOS));
}

/** Primer elemento enfocable del panel (destino del foco al abrir). */
export function focoInicial(panel) {
  const focos = focosDe(panel);
  return focos.length > 0 ? focos[0] : null;
}

/**
 * Cicla Tab/Shift+Tab entre el primer y el último enfocable del panel.
 * Devuelve true si consumió el evento (para que el llamador no lo reprocese).
 */
export function ciclarFocoTab(panel, event) {
  if (event.key !== "Tab" || !panel) return false;
  const focos = focosDe(panel);
  if (focos.length === 0) return false;
  const primero = focos[0];
  const ultimo = focos[focos.length - 1];
  if (event.shiftKey && document.activeElement === primero) {
    event.preventDefault();
    ultimo.focus();
    return true;
  }
  if (!event.shiftKey && document.activeElement === ultimo) {
    event.preventDefault();
    primero.focus();
    return true;
  }
  return false;
}
