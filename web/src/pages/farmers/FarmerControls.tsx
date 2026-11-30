import { PlusIcon, SearchIcon, type LucideIcon } from "lucide-react";
import { useId, useState, type SubmitEvent } from "react";
import {
  DISTANCES,
  MAX_PRODUCTS,
  type Distance,
  type FarmerFilters,
  type FarmerSort,
} from "../../api/farmers";
import { MAX_SEARCH_TERM } from "../../api/pagination";
import { filterToggleClasses } from "../../components/buttonClasses";
import { FilterChip } from "../../components/FilterChip";
import { FilterToggle } from "../../components/FilterToggle";
import { JOINED_BUTTON_CLASSES, JOINED_INPUT_CLASSES } from "../../components/joinedFieldClasses";
import { ToggleGroup, type ToggleOption } from "../../components/ToggleGroup";
import { useSyncedValue } from "../../hooks/useSyncedValue";
import { FIRST_DISTANCE, withProduct } from "./farmerParams";

// as duas escolhas alinham os botões pela largura do rótulo
const LABEL_CLASSES = "sm:w-28";
const FILTER_BUTTON_CLASSES = `${filterToggleClasses("large")} self-start lg:hidden`;
// abaixo de 1024 px Vende e Distância abrem no botão, acima ficam abertos
const PANEL_CLASSES = "space-y-5 lg:block";

function without(products: string[], product: string): string[] {
  return products.filter((item) => item !== product);
}

// o nome e a ordem ficam sempre à vista, então só conta o que está no painel
function activeCount({ products, distance }: FarmerFilters): number {
  return [products.length > 0, distance !== FIRST_DISTANCE].filter(Boolean).length;
}

const DISTANCE_OPTIONS: ToggleOption<Distance | null>[] = [
  ...DISTANCES.map((distance) => ({ value: distance, label: `Até ${distance} km` })),
  { value: null, label: "Qualquer distância" },
];
const SORT_OPTIONS: ToggleOption<FarmerSort>[] = [
  { value: "reputation", label: "Melhor avaliados" },
  { value: "distance", label: "Mais próximos" },
];

interface TextSearchProps {
  label: string;
  // o valor aplicado, que o campo mostra de novo quando o endereço muda
  applied: string;
  action: string;
  icon: LucideIcon;
  clearOnSubmit?: boolean;
  onSubmit: (value: string) => void;
}

function TextSearch({
  label,
  applied,
  action,
  icon: Icon,
  clearOnSubmit = false,
  onSubmit,
}: Readonly<TextSearchProps>) {
  const id = useId();
  const [value, setValue] = useSyncedValue(applied);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit(value);
    if (clearOnSubmit) setValue("");
  }

  return (
    <form onSubmit={submit}>
      <label htmlFor={id} className="mb-2 block text-lg font-bold">
        {label}
      </label>
      <div className="flex">
        <input
          id={id}
          type="search"
          maxLength={MAX_SEARCH_TERM}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          className={JOINED_INPUT_CLASSES}
        />
        <button type="submit" aria-label={action} className={JOINED_BUTTON_CLASSES}>
          <Icon aria-hidden="true" className="size-6" />
        </button>
      </div>
    </form>
  );
}

interface FarmerControlsProps {
  filters: FarmerFilters;
  onChange: (filters: FarmerFilters) => void;
}

export function FarmerControls({ filters, onChange }: Readonly<FarmerControlsProps>) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const { products } = filters;
  const active = activeCount(filters);

  function change(changes: Partial<FarmerFilters>) {
    onChange({ ...filters, ...changes });
  }

  return (
    <div className="flex flex-col gap-5">
      <TextSearch
        label="Nome do agricultor ou do sítio"
        applied={filters.name}
        action="Buscar"
        icon={SearchIcon}
        onSubmit={(name) => change({ name: name.trim() })}
      />
      <ToggleGroup
        label="Ordem"
        labelClassName={LABEL_CLASSES}
        options={SORT_OPTIONS}
        value={filters.sort}
        stackFromLg
        onChange={(sort) => change({ sort })}
      />
      <FilterToggle
        open={open}
        panelId={panelId}
        count={active}
        onToggle={() => setOpen(!open)}
        className={FILTER_BUTTON_CLASSES}
      />
      <div id={panelId} className={`${open ? "block" : "hidden"} ${PANEL_CLASSES}`}>
        <div>
          {products.length < MAX_PRODUCTS ? (
            <TextSearch
              label="Vende"
              applied=""
              clearOnSubmit
              action="Adicionar"
              icon={PlusIcon}
              onSubmit={(product) => change({ products: withProduct(products, product) })}
            />
          ) : (
            <p className="text-lg">Você já escolheu {MAX_PRODUCTS} produtos, o máximo.</p>
          )}
          {products.length > 0 && (
            <ul aria-label="Produtos procurados" className="flex flex-wrap gap-2 pt-3">
              {products.map((product) => (
                <li key={product}>
                  <FilterChip
                    label={product}
                    onRemove={() => change({ products: without(products, product) })}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
        <ToggleGroup
          label="Distância"
          labelClassName={LABEL_CLASSES}
          options={DISTANCE_OPTIONS}
          value={filters.distance}
          stackFromLg
          onChange={(distance) => change({ distance })}
        />
      </div>
    </div>
  );
}
