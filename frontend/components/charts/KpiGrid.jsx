"use client";

import { EMPTY_CHART_LIST } from "./chartTokens";
import KpiTile from "./KpiTile";

const COLUMN_CLASSES = {
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-3",
  4: "sm:grid-cols-4",
};

/**
 * Grilla de keys informativas sobre `KpiTile`.
 *
 * Dos modos: `items` (datos declarativos, cada uno con `id` o `label` estable) o
 * `children` (tiles ya construidos por la vista). Reemplaza los grids
 * duplicados de los módulos analíticos.
 *
 * @param {object} props
 * @param {Array<Record<string, unknown>>} [props.items]
 * @param {2 | 3 | 4} [props.columns]
 * @param {React.ReactNode} [props.children]
 */
export default function KpiGrid({ items = EMPTY_CHART_LIST, columns = 4, children = null }) {
  const columnClass = COLUMN_CLASSES[columns] ?? COLUMN_CLASSES[4];

  return (
    <div className={`grid grid-cols-2 gap-3 ${columnClass} sm:gap-4`}>
      {children
        ? children
        : items.map((item) => (
            <KpiTile key={item.id ?? item.label} {...item} />
          ))}
    </div>
  );
}
