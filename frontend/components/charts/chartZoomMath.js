/**
 * Matemática pura del zoom y el paneo.
 *
 * `ChartZoom` mide y transforma en el DOM, pero la escala y el desplazamiento
 * se calculan acá: sin React y sin DOM, para poder testearlas aisladas.
 *
 * La transformación se expresa como `{ scale, x, y }` en píxeles del
 * contenedor, con origen en su esquina superior izquierda.
 */

/** Escala mínima: 1 dibuja el gráfico como se ve en reposo. */
export const ZOOM_MIN_SCALE = 1;

/**
 * Escala máxima: por encima de 3× una red de 15 nodos compactos (12/8/4) se
 * desarma en píxeles y el usuario pierde la forma del grafo.
 */
export const ZOOM_MAX_SCALE = 3;

/** Factor por paso de rueda o de clic: pasos chicos, el usuario repite. */
export const ZOOM_STEP_FACTOR = 1.2;

/** Transformación en reposo: escala 1 y el contenido en su origen. */
export const ZOOM_IDENTITY = Object.freeze({
  scale: ZOOM_MIN_SCALE,
  x: 0,
  y: 0,
});

/**
 * Acota una escala al rango permitido. Un valor no numérico (una rueda con
 * `deltaY` raro) vuelve al mínimo en lugar de dejar la transformación en `NaN`.
 * @param {number} scale
 * @returns {number}
 */
export function clampScale(scale) {
  if (!Number.isFinite(scale)) return ZOOM_MIN_SCALE;
  return Math.min(ZOOM_MAX_SCALE, Math.max(ZOOM_MIN_SCALE, scale));
}

/**
 * Transformación en reposo (escala 1, origen). Es una copia nueva para que el
 * llamador pueda compararla por valor.
 * @returns {{ scale: number, x: number, y: number }}
 */
export function resetTransform() {
  return { ...ZOOM_IDENTITY };
}

/**
 * Aplica un factor de zoom manteniendo fijo el punto del contenedor que el
 * usuario está mirando (`point`): en coordenadas del contenido ese punto es
 * `(point - offset) / scale`, así que tras cambiar la escala el offset se
 * recalcula para no moverlo.
 * @param {{ scale: number, x: number, y: number }} transform
 * @param {number} factor > 1 acerca, < 1 aleja
 * @param {{ x: number, y: number }} [point] punto fijo en px del contenedor
 * @returns {{ scale: number, x: number, y: number }}
 */
export function applyZoom(transform, factor, point = { x: 0, y: 0 }) {
  const scale = clampScale(transform.scale * factor);
  if (scale === transform.scale) return transform;

  const ratio = scale / transform.scale;
  return {
    scale,
    x: point.x - (point.x - transform.x) * ratio,
    y: point.y - (point.y - transform.y) * ratio,
  };
}

/**
 * Desplaza el contenido. A escala 1 no hay nada oculto que traer a la vista, así
 * que el arrastre vuelve al origen en lugar de correr el gráfico fuera del
 * marco.
 * @param {{ scale: number, x: number, y: number }} transform
 * @param {number} deltaX px recorridos desde el inicio del arrastre
 * @param {number} deltaY
 * @returns {{ scale: number, x: number, y: number }}
 */
export function applyPan(transform, deltaX, deltaY) {
  const scale = clampScale(transform.scale);
  if (scale === ZOOM_MIN_SCALE) return resetTransform();

  return { scale, x: transform.x + deltaX, y: transform.y + deltaY };
}

/**
 * Punto del contenedor a partir de un evento de puntero o rueda, para anclar el
 * zoom donde está el cursor.
 * @param {HTMLElement | null} node
 * @param {{ clientX: number, clientY: number }} event
 * @returns {{ x: number, y: number }}
 */
export function pointerPoint(node, event) {
  const rect = node?.getBoundingClientRect?.();
  if (!rect) return { x: 0, y: 0 };
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

/**
 * Centro del contenedor: los botones no tienen un puntero propio, y ampliar
 * desde el centro mantiene el grafo a la vista.
 * @param {HTMLElement | null} node
 * @returns {{ x: number, y: number }}
 */
export function centerPoint(node) {
  const rect = node?.getBoundingClientRect?.();
  if (!rect) return { x: 0, y: 0 };
  return { x: rect.width / 2, y: rect.height / 2 };
}
