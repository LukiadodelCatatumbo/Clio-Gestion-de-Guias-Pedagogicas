"use client";

import { useId } from "react";

/**
 * Interruptor accesible institucional idéntico a `front/app/components/toggleSwitch.jsx`.
 * - Activo (`checked === true`): verde SENA `bg-[#39A900] dark:bg-[#39A900]`
 * - Inactivo (`checked === false`): rojo institucional `bg-red-400 dark:bg-rose-600`
 * - Soporta tanto `onChange` como `onToggle` y área táctil móvil `>= 44x44px`.
 */
export function ToggleSwitch({
  checked = false,
  onChange,
  onToggle,
  disabled = false,
  loading = false,
  label = "Cambiar estado",
  id: customId,
}) {
  const autoId = useId();
  const inputId = customId || autoId;
  const isDisabled = disabled || loading;

  const handleChange = () => {
    if (isDisabled) return;
    const next = !checked;
    onChange?.(next);
    onToggle?.(next);
  };

  return (
    <label
      htmlFor={inputId}
      className={`relative inline-flex items-center justify-center min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 select-none ${
        isDisabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"
      }`}
    >
      <input
        type="checkbox"
        id={inputId}
        className="sr-only peer"
        aria-label={label}
        checked={Boolean(checked)}
        onChange={handleChange}
        disabled={isDisabled}
      />
      <span className="sr-only">{label}</span>
      <span
        className={`w-9 h-5 flex items-center rounded-full p-1 transition-colors duration-300 ease-in-out peer-focus-visible:ring-2 peer-focus-visible:ring-[#39A900] peer-focus-visible:ring-offset-2 dark:peer-focus-visible:ring-offset-slate-900 ${
          checked ? "bg-[#39A900] dark:bg-[#39A900]" : "bg-red-400 dark:bg-rose-600"
        }`}
      >
        <span
          className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-300 ease-in-out ${
            checked ? "translate-x-3.5" : "-translate-x-0.5"
          }`}
        />
      </span>
    </label>
  );
}

export default ToggleSwitch;
