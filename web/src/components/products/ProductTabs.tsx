import type { MyProductCounts } from "../../api/products";
import { SELECTED_OUTLINE } from "../selection";
import type { ProductTab } from "./productState";

const TAB_CLASSES =
  "flex h-12 items-center gap-2 rounded-full border border-stone-400 bg-white px-5 font-bold " +
  "hover:bg-stone-100 aria-pressed:border-lime-800 focus-visible:outline-2 " +
  "focus-visible:outline-offset-2 focus-visible:outline-lime-800";
const TABS: { id: ProductTab; label: string }[] = [
  { id: "all", label: "Todos" },
  { id: "available", label: "Disponíveis" },
  { id: "hidden", label: "Fora do catálogo" },
];

interface ProductTabsProps {
  counts: MyProductCounts;
  chosen: ProductTab;
  onChoose: (tab: ProductTab) => void;
}

export function ProductTabs({ counts, chosen, onChoose }: Readonly<ProductTabsProps>) {
  return (
    <fieldset aria-label="Mostrar produtos" className="flex min-w-0 flex-wrap gap-2">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          aria-pressed={tab.id === chosen}
          onClick={() => onChoose(tab.id)}
          className={tab.id === chosen ? `${TAB_CLASSES} ${SELECTED_OUTLINE}` : TAB_CLASSES}
        >
          {tab.label}
          <span className="tabular-nums">{counts[tab.id]}</span>
        </button>
      ))}
    </fieldset>
  );
}
