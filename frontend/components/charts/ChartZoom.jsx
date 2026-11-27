"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  applyPan,
  applyZoom,
  centerPoint,
  pointerPoint,
  resetTransform,
  ZOOM_IDENTITY,
  ZOOM_MAX_SCALE,
  ZOOM_MIN_SCALE,
  ZOOM_STEP_FACTOR,
} from "./chartZoomMath";

const CONTROL_CLASS =
  "inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-sm text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800";

/**
 * Zoom y paneo de un área de dibujo.
 *
 * El gráfico se dibuja en un contenedor propio y se transforma con CSS
 * (`translate` + `scale`), así que el wrapper no toca el contrato de la
 * gráfica: los children siguen siendo el área de dibujo tal cual. La rueda
 * hace zoom directo sobre el gráfico; cuando ya está en escala 1 y se rueda
 * hacia abajo no hay nada que alejar, así que el evento pasa y la página sigue
 * scrolleando. Los botones +/−/reset quedan como alternativa accesible.
 * como el zoom del navegador. El arrastre desplaza el contenido ya ampliado.
 *
 * La transformación se expresa como `{ scale, x, y }` en píxeles del
 * contenedor, con origen en su esquina superior izquierda, y toda su matemática
 * vive en helpers puros (`chartZoomMath.js`) para poder testearla sin DOM.
 *
 * @param {object} props
 * @param {React.ReactNode} props.children área de dibujo a transformar
 */
export default function ChartZoom({ children }) {
  const [transform, setTransform] = useState(ZOOM_IDENTITY);
  const containerRef = useRef(null);
  const dragRef = useRef(null);

  const zoomBy = useCallback(
    (factor, point) => {
      setTransform((current) => applyZoom(current, factor, point));
    },
    [],
  );

  const handleZoomIn = useCallback(() => {
    zoomBy(ZOOM_STEP_FACTOR, centerPoint(containerRef.current));
  }, [zoomBy]);

  const handleZoomOut = useCallback(() => {
    zoomBy(1 / ZOOM_STEP_FACTOR, centerPoint(containerRef.current));
  }, [zoomBy]);

  const handleReset = useCallback(() => {
    setTransform(resetTransform());
  }, []);

  const handlePointerDown = useCallback(
    (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      dragRef.current = {
        pointerId: event.pointerId,
        clientX: event.clientX,
        clientY: event.clientY,
        transform,
      };
      event.currentTarget.setPointerCapture?.(event.pointerId);
    },
    [transform],
  );

  const handlePointerMove = useCallback((event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setTransform(
      applyPan(
        drag.transform,
        event.clientX - drag.clientX,
        event.clientY - drag.clientY,
      ),
    );
  }, []);

  const handlePointerUp = useCallback((event) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  }, []);

  /**
   * La rueda se escucha como evento nativo y no con `onWheel`: React registra
   * `wheel` como pasivo en la raíz, y ahí `preventDefault` no evita el scroll de
   * la página.
   *
   * La rueda hace zoom directo sobre el gráfico. Con la escala en el mínimo y
   * rueda hacia abajo no hay nada que alejar, así que se deja pasar el evento y
   * la página sigue scrolleando: el gráfico no secuestra el scroll cuando ya no
   * puede responder.
   */
  useEffect(() => {
    const node = containerRef.current;
    if (!node) return undefined;

    const handleWheel = (event) => {
      if (event.deltaY === 0) return;
      const zoomingIn = event.deltaY < 0;
      if (!zoomingIn && transform.scale <= ZOOM_MIN_SCALE) return;
      event.preventDefault();
      const factor = zoomingIn ? ZOOM_STEP_FACTOR : 1 / ZOOM_STEP_FACTOR;
      zoomBy(factor, pointerPoint(node, event));
    };

    node.addEventListener("wheel", handleWheel, { passive: false });
    return () => node.removeEventListener("wheel", handleWheel);
  }, [zoomBy, transform.scale]);

  const zoomed = transform.scale > ZOOM_MIN_SCALE;

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden">
      <div
        data-testid="chart-zoom-surface"
        className="h-full w-full"
        style={{
          transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
          transformOrigin: "0 0",
          cursor: zoomed ? "grab" : "default",
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {children}
      </div>

      <div
        role="group"
        aria-label="Controles de zoom"
        className="absolute right-0 top-0 z-20 flex items-center gap-1"
      >
        <button
          type="button"
          aria-label="Acercar"
          className={CONTROL_CLASS}
          onClick={handleZoomIn}
          disabled={transform.scale >= ZOOM_MAX_SCALE}
        >
          +
        </button>
        <button
          type="button"
          aria-label="Alejar"
          className={CONTROL_CLASS}
          onClick={handleZoomOut}
          disabled={transform.scale <= ZOOM_MIN_SCALE}
        >
          −
        </button>
        <button
          type="button"
          aria-label="Restablecer zoom"
          className={CONTROL_CLASS}
          onClick={handleReset}
          disabled={!zoomed && transform.x === 0 && transform.y === 0}
        >
          ↺
        </button>
      </div>
    </div>
  );
}
