"use client";

import { useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { ActionButton } from "@/components/common/ActionButton";
import { StandardInput } from "@/components/common/StandardInput";
import { FormSelectSearchable } from "@/components/common/FormSelectSearchable";
import { DiscardChangesModal } from "@/components/common/DiscardChangesModal";
import { useDirtyStateGuard } from "@/hooks/useDirtyStateGuard";
import { CampoTextoLargo } from "./CampoTextoLargo";
import { VistaPreviaGuia } from "./VistaPreviaGuia";

/**
 * AsistenteGuia crea o edita una guía por secciones (formato GFPI-F-135):
 * paso 1 identificación, un paso por momento pedagógico (los base vienen de
 * /api/config y el instructor puede agregar más) y una vista previa con la
 * guía armada, donde elige guardarla como borrador o enviarla a revisión.
 *
 * Vistas de página completa (rutas /guias/nueva y /guias/editar/?id=…):
 * la navegación de pasos vive en esta vista y el guardado delega en
 * onGuardar(datos) — el payload conserva el contrato REST intacto.
 */
export function AsistenteGuia({
  inicial = null,
  catalogo,
  sesion,
  config,
  onGuardar,
  onCerrar,
}) {
  // Derivados del catálogo: recomputados solo si /api/config cambia.
  const momentosBase = useMemo(
    () => (config.momentos?.length ? config.momentos : []),
    [config.momentos],
  );
  const nombresBase = useMemo(
    () => new Set(momentosBase.map((m) => m.nombre)),
    [momentosBase],
  );
  const [paso, setPaso] = useState(0);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [datos, setDatos] = useState({
    titulo: inicial?.titulo || "",
    descripcion: inicial?.descripcion || "",
    programa: inicial?.programa || catalogo.programas[0] || "",
    etiquetas: Array.isArray(inicial?.etiquetas)
      ? inicial.etiquetas.join(", ")
      : inicial?.etiquetas || "",
    contenido: inicial?.contenido || "",
  });
  const [momentos, setMomentos] = useState(() => {
    if (inicial?.momentos?.length) {
      return inicial.momentos.map((m) => ({ nombre: m.nombre, contenido: m.contenido }));
    }
    return momentosBase.map((m) => ({ nombre: m.nombre, contenido: "" }));
  });

  // Guard de cambios sin guardar (useDirtyStateGuard del estándar): compara
  // el formulario serializado contra su estado inicial.
  const formaInicialRef = useRef(JSON.stringify({ datos, momentos }));
  const isDirty = useMemo(
    () => JSON.stringify({ datos, momentos }) !== formaInicialRef.current,
    [datos, momentos],
  );
  const { showDiscardModal, handleAttemptClose, confirmDiscard, cancelDiscard } =
    useDirtyStateGuard({ isDirty, onClose: onCerrar, isOpen: true });

  const temasDisponibles = catalogo.temas?.[datos.programa] || [];
  // El instructor siempre es el responsable de su guía (regla del servidor:
  // solo los instructores crean, a su propio nombre).
  const totalPasos = momentos.length + 2;
  const esMomento = paso >= 1 && paso <= momentos.length;
  const momentoActual = esMomento ? momentos[paso - 1] : null;
  const enVistaPrevia = paso === totalPasos - 1;

  const setDato = (campo) => (e) => setDatos({ ...datos, [campo]: e.target.value });
  const setMomento = (campo, i) => (e) =>
    setMomentos(momentos.map((m, j) => (j === i ? { ...m, [campo]: e.target.value } : m)));

  const agregarMomento = () => {
    setMomentos([...momentos, { nombre: "", contenido: "" }]);
    setPaso(momentos.length + 1); // el paso del momento recién agregado
    setError("");
  };
  const quitarMomento = (i) => {
    setMomentos(momentos.filter((_, j) => j !== i));
    setPaso((p) => Math.min(p, momentos.length));
    setError("");
  };

  const continuar = () => {
    setError("");
    if (paso === 0) {
      if (!datos.programa || !datos.titulo) {
        setError("elige el programa de formación y el tema de la guía");
        return;
      }
    }
    if (momentoActual) {
      if (!momentoActual.contenido.trim()) {
        setError("escribe el contenido de este momento antes de continuar");
        return;
      }
      if (!nombresBase.has(momentoActual.nombre) && !momentoActual.nombre.trim()) {
        setError("dale un nombre al momento antes de continuar");
        return;
      }
    }
    setPaso(paso + 1);
  };

  const guardar = async (estado) => {
    setError("");
    setGuardando(true);
    try {
      await onGuardar({
        titulo: datos.titulo,
        descripcion: datos.descripcion,
        programa: datos.programa,
        contenido: datos.contenido,
        autor: sesion.usuario,
        estado,
        etiquetas: datos.etiquetas
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        momentos: momentos.map((m) => ({ nombre: m.nombre, contenido: m.contenido })),
      });
    } catch (err) {
      setError(err.message);
      setGuardando(false);
    }
  };

  const tituloPaso = paso === 0
    ? "Identificación de la guía"
    : enVistaPrevia
      ? "Vista previa de la guía"
      : `Momento ${paso} de ${momentos.length}`;
  const momentoBase = momentoActual
    ? momentosBase.find((m) => m.nombre === momentoActual.nombre)
    : null;

  return (
    <div className="max-w-3xl mx-auto">
      <div
        className="flex items-center gap-2 mb-6"
        aria-label={`Paso ${paso + 1} de ${totalPasos}`}
      >
        {Array.from({ length: totalPasos }, (_, i) => (
          <span
            key={i}
            className={`h-1.5 w-8 rounded-full ${i <= paso ? "bg-[#39A900]" : "bg-slate-200 dark:bg-slate-700"}`}
            aria-hidden="true"
          />
        ))}
        <span className="ml-2 text-sm font-bold text-slate-700 dark:text-slate-300">
          {tituloPaso}
        </span>
      </div>

      {paso === 0 && (
        <div className="space-y-4">
          <FormSelectSearchable
            label="Programa de formación"
            required
            value={datos.programa}
            onChange={(valor) => setDatos({ ...datos, programa: valor || "", titulo: "" })}
            options={(catalogo.programas || []).map((p) => ({ value: p, label: p }))}
            placeholder="Selecciona un programa…"
          />
          <FormSelectSearchable
            label="Tema"
            required
            value={datos.titulo || null}
            onChange={(valor) => setDatos({ ...datos, titulo: valor || "" })}
            options={temasDisponibles.map((t) => ({ value: t, label: t }))}
            placeholder={datos.programa ? "Selecciona un tema…" : "Primero elige el programa"}
            disabled={temasDisponibles.length === 0}
          />
          <StandardInput
            label="Instructor responsable"
            value={sesion.nombre}
            readOnly
            disabled
          />
          <CampoTextoLargo
            label="Presentación"
            rows={3}
            value={datos.descripcion}
            onChange={setDato("descripcion")}
            placeholder="Propósito y alcance de la guía (sección Presentación del formato GFPI-F-135)"
          />
          <StandardInput
            label="Etiquetas (separadas por coma)"
            value={datos.etiquetas}
            onChange={setDato("etiquetas")}
            placeholder="bases de datos, sql, modelado"
          />
        </div>
      )}

      {momentoActual && (
        <div className="space-y-4">
          {nombresBase.has(momentoActual.nombre) ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 px-4 py-3">
              <strong className="text-sm font-bold text-slate-900 dark:text-white">
                Momento {paso} · {momentoActual.nombre}
              </strong>
              {momentoBase?.descripcion && (
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  {momentoBase.descripcion}
                </p>
              )}
            </div>
          ) : (
            <StandardInput
              label="Nombre del momento"
              required
              value={momentoActual.nombre}
              onChange={setMomento("nombre", paso - 1)}
              placeholder="Ej. Evaluación y cierre, Proyecto de aula…"
            />
          )}
          <CampoTextoLargo
            label="Contenido del momento"
            required
            rows={8}
            value={momentoActual.contenido}
            onChange={setMomento("contenido", paso - 1)}
            placeholder="Describe las actividades, orientaciones, recursos y productos de este momento…"
          />
          <div className="flex flex-wrap gap-2">
            <ActionButton variant="ghost" onClick={agregarMomento}>
              <Plus className="size-4" aria-hidden="true" /> Agregar momento
            </ActionButton>
            {!nombresBase.has(momentoActual.nombre) && (
              <ActionButton
                variant="ghost"
                className="text-rose-600 dark:text-rose-400"
                onClick={() => quitarMomento(paso - 1)}
              >
                <Trash2 className="size-4" aria-hidden="true" /> Quitar este momento
              </ActionButton>
            )}
          </div>
        </div>
      )}

      {enVistaPrevia && (
        <div className="space-y-4">
          <VistaPreviaGuia
            datos={datos}
            momentos={momentos}
            instructorNombre={sesion.nombre}
          />
          <div className="flex flex-wrap gap-2">
            <ActionButton variant="ghost" onClick={agregarMomento}>
              <Plus className="size-4" aria-hidden="true" /> Agregar momento
            </ActionButton>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-4 text-sm font-medium text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3 mt-6 pt-4 border-t border-slate-200 dark:border-slate-800">
        {paso === 0 ? (
          <ActionButton variant="ghost" onClick={handleAttemptClose} disabled={guardando}>
            Cancelar
          </ActionButton>
        ) : (
          <ActionButton
            variant="ghost"
            onClick={() => {
              setError("");
              setPaso(paso - 1);
            }}
            disabled={guardando}
          >
            <ChevronLeft className="size-4" aria-hidden="true" /> Regresar
          </ActionButton>
        )}
        {!enVistaPrevia && (
          <ActionButton onClick={continuar} disabled={guardando}>
            Continuar <ChevronRight className="size-4" aria-hidden="true" />
          </ActionButton>
        )}
        {enVistaPrevia && !inicial?.id && (
          <>
            <ActionButton
              variant="secondary"
              loading={guardando}
              disabled={guardando}
              onClick={() => guardar("borrador")}
            >
              Guardar como borrador
            </ActionButton>
            <ActionButton onClick={() => guardar("revision")}>Enviar a revisión</ActionButton>
          </>
        )}
        {enVistaPrevia && inicial?.id && (
          <>
            <ActionButton
              variant="secondary"
              loading={guardando}
              disabled={guardando}
              onClick={() => guardar(inicial.estado)}
            >
              Guardar cambios
            </ActionButton>
            {inicial.estado !== "aprobada" && inicial.estado !== "publicada" && (
              <ActionButton onClick={() => guardar("revision")}>
                Guardar y enviar a revisión
              </ActionButton>
            )}
          </>
        )}
      </div>

      <DiscardChangesModal
        isOpen={showDiscardModal}
        onConfirmDiscard={confirmDiscard}
        onCancel={cancelDiscard}
      />
    </div>
  );
}

export default AsistenteGuia;
