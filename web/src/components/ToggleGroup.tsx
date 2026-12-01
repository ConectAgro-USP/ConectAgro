import { useId } from "react";
import { SELECTED_OUTLINE } from "./selection";

// no celular os botões dividem a largura, e quebram de linha se não couberem
const TOGGLE_CLASSES =
  "h-11 flex-1 rounded-full border border-stone-400 bg-white px-2 font-bold whitespace-nowrap " +
  "sm:flex-none sm:px-5 focus-visible:outline-2 focus-visible:outline-offset-2 " +
  "focus-visible:outline-lime-800 aria-pressed:border-lime-800 " +
  "disabled:cursor-not-allowed disabled:opacity-60";
// a partir de 1024 px, uma pílula por linha, para caber numa coluna estreita
const STACKED_CLASSES = "lg:flex-col lg:items-stretch";

export interface ToggleOption<Value> {
  value: Value;
  label: string;
}

interface ToggleGroupProps<Value> {
  label: string;
  // sem rótulo à vista, quando os botões já dizem o que escolhem
  hideLabel?: boolean;
  labelClassName?: string;
  options: ToggleOption<Value>[];
  value: Value;
  disabled?: boolean;
  stackFromLg?: boolean;
  className?: string;
  onChange: (value: Value) => void;
}

export function ToggleGroup<Value>({
  label,
  hideLabel = false,
  labelClassName = "sm:w-auto",
  options,
  value,
  disabled = false,
  stackFromLg = false,
  className = "",
  onChange,
}: Readonly<ToggleGroupProps<Value>>) {
  const labelId = useId();
  const layout = stackFromLg ? STACKED_CLASSES : "";

  return (
    <fieldset
      aria-labelledby={hideLabel ? undefined : labelId}
      aria-label={hideLabel ? label : undefined}
      className={`flex min-w-0 flex-wrap items-center gap-2 ${layout} ${className}`}
    >
      {!hideLabel && (
        <span id={labelId} className={`w-full text-lg font-bold sm:mr-2 ${labelClassName}`}>
          {label}
        </span>
      )}
      {options.map((option) => {
        const pressed = option.value === value;
        return (
          <button
            key={option.label}
            type="button"
            aria-pressed={pressed}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={pressed ? `${TOGGLE_CLASSES} ${SELECTED_OUTLINE}` : TOGGLE_CLASSES}
          >
            {option.label}
          </button>
        );
      })}
    </fieldset>
  );
}
