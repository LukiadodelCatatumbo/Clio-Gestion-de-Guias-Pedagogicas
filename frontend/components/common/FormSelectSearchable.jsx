"use client";

import React, { useId } from "react";
import Select from "react-select";

export function FormSelectSearchable({
  label,
  options = [],
  value,
  onChange,
  placeholder = "Seleccione una opción...",
  required = false,
  error,
  disabled = false,
  insideModal = false,
  className = "",
  id: customId,
}) {
  const autoId = useId();
  const selectId = customId || autoId;

  const selectedOption = options.find((o) => o.value === value) || null;

  return (
    <div className={`space-y-1.5 w-full ${className}`}>
      {label && (
        <label
          htmlFor={selectId}
          className="block text-xs font-semibold text-slate-700 dark:text-slate-300 select-none"
        >
          {label}
          {required && (
            <span className="ml-1 text-rose-600 dark:text-rose-400 font-bold" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}

      <Select
        instanceId={selectId}
        isDisabled={disabled}
        options={options}
        value={selectedOption}
        onChange={(val) => onChange?.(val ? val.value : null)}
        placeholder={placeholder}
        classNamePrefix="sena-select"
        menuPortalTarget={typeof document !== "undefined" ? document.body : null}
        styles={{
          menuPortal: (base) => ({ ...base, zIndex: insideModal ? 80 : 60 }),
        }}
        noOptionsMessage={() => "Sin resultados"}
      />

      {error && (
        <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}
    </div>
  );
}

export default FormSelectSearchable;
