"use client";

import React from "react";

/**
 * Arma la guía completa en el formato GFPI-F-135. La usa el asistente para
 * que el instructor revise antes de guardar o enviar a revisión, y la página
 * de detalle para mostrar el documento ya guardado (con impresión a PDF).
 * El nombre del instructor llega como prop: en el asistente es la propia
 * sesión y en el visor el autor de la guía.
 */
export function VistaPreviaGuia({ datos, momentos, instructorNombre }) {
  const llenos = momentos.filter((m) => m.contenido.trim());
  return (
    <div className="guia-doc">
      <div className="guia-portada">
        <span className="guia-entidad">
          Proceso de Gestión de la Formación Profesional Integral
        </span>
        <strong className="guia-titulo">Guía de Aprendizaje</strong>
        <span className="guia-tema">{datos.titulo || "—"}</span>
        <span className="guia-programa">{datos.programa || "—"}</span>
      </div>
      <div className="guia-seccion">
        <h4>1. Identificación de la guía</h4>
        <div className="guia-dato">
          <span>Programa de formación</span>
          {datos.programa || "—"}
        </div>
        <div className="guia-dato">
          <span>Tema / competencia</span>
          {datos.titulo || "—"}
        </div>
        <div className="guia-dato">
          <span>Instructor responsable</span>
          {instructorNombre || "—"}
        </div>
        {datos.etiquetas.trim() && (
          <div className="guia-dato">
            <span>Palabras clave</span>
            {datos.etiquetas}
          </div>
        )}
      </div>
      {datos.descripcion.trim() && (
        <div className="guia-seccion">
          <h4>2. Presentación</h4>
          <p>{datos.descripcion}</p>
        </div>
      )}
      <div className="guia-seccion">
        <h4>3. Formulación de las actividades de aprendizaje</h4>
        {llenos.length === 0 && (
          <p className="guia-vacio">Esta guía aún no tiene momentos escritos.</p>
        )}
        {llenos.map((m, i) => (
          <div key={`${m.nombre}-${i}`} className="guia-momento">
            <h5>
              3.{i + 1} {m.nombre}
            </h5>
            <p>{m.contenido}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default VistaPreviaGuia;
