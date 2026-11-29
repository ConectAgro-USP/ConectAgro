import { CheckIcon, FunnelIcon } from "lucide-react";
import { useEffect, useId, useRef, useState, type SubmitEvent } from "react";
import { CATALOG_SORTS, type CatalogFilters } from "../../api/products";
import { PrimaryButton } from "../../components/Button";
import { TextField } from "../../components/TextField";
import { useSyncedValue } from "../../hooks/useSyncedValue";
import { parseQuantity, SORT_LABELS } from "./catalogParams";

const FILTER_BUTTON_CLASSES =
  "flex h-14 w-full items-center justify-center gap-2 rounded-lg border border-stone-400 bg-white px-5 " +
  "font-bold focus-visible:outline-2 focus-visible:outline-offset-2 " +
  "focus-visible:outline-lime-800 aria-expanded:border-lime-800 aria-expanded:bg-lime-100 " +
  "aria-expanded:text-lime-900 lg:hidden";
const PANEL_CLASSES =
  "gap-6 rounded-xl border border-stone-300 bg-white p-5 shadow-sm lg:grid";
const SORT_BUTTON_CLASSES =
  "flex min-h-14 w-full items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left " +
  "text-lg font-bold focus-visible:outline-2 focus-visible:outline-offset-2 " +
  "focus-visible:outline-lime-800";

interface CatalogControlsProps {
  filters: CatalogFilters;
  onChange: (filters: CatalogFilters) => void;
}

function activeCount(filters: CatalogFilters): number {
  return [filters.expirationFrom !== "", filters.minQuantity !== null].filter(Boolean).length;
}

export function CatalogControls({ filters, onChange }: Readonly<CatalogControlsProps>) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const filterButtonRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const active = activeCount(filters);
  const [day, setDay] = useSyncedValue(filters.expirationFrom);
  const [quantity, setQuantity] = useSyncedValue(String(filters.minQuantity ?? ""));

  useEffect(() => {
    if (open) {
      wasOpen.current = true;
    } else if (wasOpen.current) {
      filterButtonRef.current?.focus();
      wasOpen.current = false;
    }
  }, [open]);

  function apply(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    onChange({ ...filters, expirationFrom: day, minQuantity: parseQuantity(quantity) });
    setOpen(false);
  }

  return (
    <div className="lg:sticky lg:top-6">
      <button
        ref={filterButtonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
        className={FILTER_BUTTON_CLASSES}
      >
        <FunnelIcon aria-hidden="true" className="size-5" />
        {active === 0 ? "Filtros e ordenação" : `Filtros e ordenação (${active})`}
      </button>
      <aside
        id={panelId}
        aria-label="Filtros e ordenação"
        className={`${open ? "grid" : "hidden"} ${PANEL_CLASSES} mt-3`}
      >
        <fieldset className="grid gap-3">
          <legend className="mb-2 text-lg font-bold">Ordenar por</legend>
          {CATALOG_SORTS.map((sort) => {
            const selected = filters.sort === sort;
            return (
              <button
                key={sort}
                type="button"
                aria-pressed={selected}
                onClick={() => onChange({ ...filters, sort })}
                className={`${SORT_BUTTON_CLASSES} ${
                  selected
                    ? "border-lime-800 bg-lime-100 text-lime-950"
                    : "border-stone-400 bg-white hover:bg-stone-100"
                }`}
              >
                {SORT_LABELS[sort]}
                {selected && <CheckIcon aria-hidden="true" className="size-5 shrink-0" />}
              </button>
            );
          })}
        </fieldset>
        <form aria-label="Filtros" onSubmit={apply} className="grid gap-4">
          <TextField
            label="Vence depois de"
            type="date"
            required={false}
            value={day}
            onChange={(event) => setDay(event.target.value)}
          />
          <TextField
            label="Quantidade mínima"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            required={false}
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
          />
          <PrimaryButton className="w-full">Aplicar filtros</PrimaryButton>
        </form>
      </aside>
    </div>
  );
}
