import { EMPTY_CHART_LIST, formatChartValue } from "./chartTokens";

/**
 * Tabla alternativa accesible para una gráfica de Nivo.
 *
 * Nivo dibuja SVG sin estructura navegable por lector de pantalla, así que cada
 * gráfica publica sus valores en esta tabla (`sr-only`) además del `aria-label`
 * del área de dibujo. Las filas deben traer `id` estable: nunca se usa el
 * índice como key (AGENTS §4.2).
 *
 * @param {object} props
 * @param {string} props.caption resumen de qué muestra la tabla
 * @param {Array<{ key: string, label: string }>} props.columns
 * @param {Array<{ id: string | number } & Record<string, unknown>>} props.rows
 */
export default function ChartDataTable({ caption, columns = EMPTY_CHART_LIST, rows = EMPTY_CHART_LIST }) {
  if (!columns.length || !rows.length) return null;

  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr>
          {columns.map((column) => (
            <th key={column.key} scope="col">
              {column.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            {columns.map((column) => (
              <td key={column.key}>{formatChartValue(row[column.key])}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
