import { FunnelIcon } from "lucide-react";
import { filterToggleClasses, type ButtonSize } from "./buttonClasses";

interface FilterToggleProps {
  open: boolean;
  panelId: string;
  count: number;
  onToggle: () => void;
  size: ButtonSize;
  className?: string;
}

export function FilterToggle({
  open,
  panelId,
  count,
  onToggle,
  size,
  className = "",
}: Readonly<FilterToggleProps>) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={panelId}
      onClick={onToggle}
      className={`${filterToggleClasses(size)} ${className}`}
    >
      <FunnelIcon aria-hidden="true" className="size-5" />
      {count === 0 ? "Filtrar" : `Filtros (${count})`}
    </button>
  );
}
