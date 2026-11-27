"use client";

import { useMemo } from "react";

import { ResponsiveCirclePacking } from "@nivo/circle-packing";

import {
  CHART_MOTION_CONFIG,
  EMPTY_CHART_LIST,
  formatChartValue,
  seriesColor,
} from "../chartTokens";
import useChartTheme from "../useChartTheme";
import usePrefersReducedMotion from "../usePrefersReducedMotion";

/**
 * Raíz vacía con el shape que exige el paquete. `EMPTY_CHART_LIST` se reutiliza
 * como `children` para no crear una identidad nueva en cada render.
 */
const EMPTY_HIERARCHY = { id: "root", children: EMPTY_CHART_LIST };

/**
 * Radio mínimo para dibujar una etiqueta. El tema pinta las etiquetas a 11px
 * en negrita y Nivo no las envuelve: un nombre de municipio de ~20 caracteres
 * mide unos 120px, así que por debajo de este radio el texto se sale del
 * círculo y pisa a los vecinos.
 */
const LABEL_MIN_RADIUS = 56;

/**
 * Las etiquetas se dibujan solo en las ramas de primer nivel (los municipios
 * en la red de centros). Nivo ubica el primer hijo en el centro del padre, así
 * que la etiqueta de un padre se cruza con la de su hijo: con una etiqueta por
 * rama no hay texto encima de texto, y el nombre de cada centro queda en el
 * tooltip y en la tabla accesible.
 * @param {{ node: { depth: number } }} label
 * @returns {boolean}
 */
function labelFirstLevelBranch(label) {
  return label.node.depth === 1;
}

/**
 * Rama de primer nivel de un nodo: sube por `parent` hasta el hijo de la raíz.
 * `path` no se usa porque en esta versión del paquete viene ordenado desde el
 * nodo hasta la raíz, lo que cambia la posición de la rama según la
 * profundidad.
 * @param {{ id: string, depth: number, parent?: object }} node
 * @returns {string | undefined}
 */
function firstLevelBranch(node) {
  let current = node;
  while (current && current.depth > 1) current = current.parent;
  return current?.id;
}

/**
 * Implementación interna del circle packing. Solo se importa a través del
 * wrapper dinámico `CirclePackingChart`.
 *
 * El color se deriva de la rama de primer nivel (el `id` de la categoría que
 * cuelga de la raíz), igual que en `TreeMapImpl`: cada municipio conserva su
 * color y sus centros lo heredan aclarado con `childColor`.
 */
export default function CirclePackingImpl({
  data = EMPTY_HIERARCHY,
  id = "id",
  value = "value",
  enableLabels = true,
  labelsSkipRadius = LABEL_MIN_RADIUS,
  labelsFilter = labelFirstLevelBranch,
  padding = 2,
  childColorModifier = 0.15,
}) {
  const theme = useChartTheme();
  const prefersReducedMotion = usePrefersReducedMotion();

  /** Orden estable de las ramas: el `id` de cada hijo de la raíz. */
  const branchIndex = useMemo(() => {
    const branches = Array.isArray(data?.children) ? data.children : EMPTY_CHART_LIST;
    return new Map(branches.map((branch, position) => [branch.id, position]));
  }, [data]);

  return (
    <ResponsiveCirclePacking
      data={data}
      id={id}
      value={value}
      theme={theme}
      colors={(node) => seriesColor(branchIndex.get(firstLevelBranch(node)) ?? 0)}
      inheritColorFromParent
      childColor={{ from: "color", modifiers: [["brighter", childColorModifier]] }}
      margin={{ top: 2, right: 2, bottom: 2, left: 2 }}
      padding={padding}
      borderWidth={1}
      borderColor={{ from: "color", modifiers: [["darker", 0.4]] }}
      enableLabels={enableLabels}
      labelsSkipRadius={labelsSkipRadius}
      labelsFilter={labelsFilter}
      labelTextColor={{ from: "color", modifiers: [["darker", 2.4]] }}
      valueFormat={formatChartValue}
      animate={!prefersReducedMotion}
      motionConfig={CHART_MOTION_CONFIG}
    />
  );
}
