/**
 * Geometría pura del grafo: sin React y sin DOM.
 *
 * `NetworkImpl` dibuja con Nivo y mide el SVG; acá queda la matemática del
 * hover (nodo más cercano al puntero y conversión de coordenadas), para poder
 * testearla aislada.
 */

import { EMPTY_CHART_LIST } from "../chartTokens";

/**
 * Nodo más cercano a un punto del área de dibujo.
 *
 * Es la base del hover: la capa interactiva cubre todo el SVG, así que el nodo
 * se elige por distancia al puntero y no por el círculo pintado. Ampliar el
 * área de captura no puede devolver el nodo equivocado: `maxDistance` recorta
 * los que quedan lejos y, entre dos candidatos, gana el de menor distancia. Un
 * empate exacto lo resuelve el primero del arreglo, para que el resultado sea
 * determinista.
 *
 * @param {Array<{ id: string, x: number, y: number }>} nodes nodos con las posiciones ya resueltas de la simulación
 * @param {number} x coordenada del puntero en unidades del SVG
 * @param {number} y
 * @param {number} maxDistance radio de captura, en unidades del SVG
 * @returns {object | null} el nodo más cercano o `null` si ninguno cae dentro
 */
export function findClosestNode(nodes, x, y, maxDistance) {
  let closest = null;
  let closestDistance = Number.POSITIVE_INFINITY;

  for (const node of nodes ?? EMPTY_CHART_LIST) {
    const distance = Math.hypot(node.x - x, node.y - y);
    if (distance > maxDistance || distance >= closestDistance) continue;
    closest = node;
    closestDistance = distance;
  }

  return closest;
}

/**
 * Convierte un punto del viewport a unidades del SVG: el rect medido puede
 * estar escalado por el CSS (el zoom del grafo), así que la proporción entre su
 * ancho real y el ancho declarado del SVG da los px por unidad. El rect de
 * origen es la superficie de hover, que arranca en el (0, 0) del área de
 * dibujo, así que su borde es el origen de coordenadas de los nodos.
 *
 * @param {{ width: number, height: number, left: number, top: number }} rect
 * @param {{ width: number, height: number }} units tamaño del SVG en sus propias unidades
 * @param {number} clientX
 * @param {number} clientY
 * @returns {{ x: number, y: number } | null} `null` si todavía no hay medidas
 */
export function svgPointFromClient(rect, units, clientX, clientY) {
  if (!rect || !(rect.width > 0) || !(units?.width > 0)) return null;

  // La escala puede ser > 1 (HTML) o < 1 (CSS ampliado por el zoom): en ambos
  // casos el punto se mide con la proporción, no en px de pantalla.
  const ratioX = units.width / rect.width;
  const ratioY =
    rect.height > 0 && units.height > 0 ? units.height / rect.height : ratioX;

  return {
    x: (clientX - rect.left) * ratioX,
    y: (clientY - rect.top) * ratioY,
  };
}
