/**
 * Marca "Inhabilitada" que acompaña al badge de estado cuando un superadmin
 * ha inhabilitado la guía. Mismo marcado en el panel y en el visor de
 * detalle, por eso vive aquí y no inline en cada página.
 */
export function BadgeInhabilitada() {
  return (
    <span className="inline-flex items-center rounded-full border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-xs font-bold text-slate-600 dark:text-slate-300">
      Inhabilitada
    </span>
  );
}

export default BadgeInhabilitada;
