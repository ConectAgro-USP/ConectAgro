import { FunnelIcon } from "lucide-react";

interface FilterToggleProps {
  open: boolean;
  panelId: string;
  count: number;
  onToggle: () => void;
  className: string;
}

export function FilterToggle({
  open,
  panelId,
  count,
  onToggle,
  className,
}: Readonly<FilterToggleProps>) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={panelId}
      onClick={onToggle}
      className={className}
    >
      <FunnelIcon aria-hidden="true" className="size-5" />
      {count === 0 ? "Filtrar" : `Filtros (${count})`}
    </button>
  );
}
