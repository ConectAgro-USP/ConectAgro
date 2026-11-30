import { SELECTED_OUTLINE } from "./selection";

export const HEADER_FOCUS_CLASSES = "focus-visible:outline-2 focus-visible:outline-lime-800";
// ícone acima do rótulo, como na barra de baixo, e o síndico cabe numa linha
export const HEADER_ITEM_CLASSES =
  "flex h-14 min-w-14 shrink-0 flex-col items-center justify-center gap-1 rounded-2xl px-2 " +
  "text-xs font-bold whitespace-nowrap text-stone-700 hover:bg-stone-100 " +
  `aria-[current=page]:text-lime-900 lg:text-[0.6875rem] xl:text-sm ${HEADER_FOCUS_CLASSES}`;

export function headerItemClasses({ isActive }: Readonly<{ isActive: boolean }>): string {
  return isActive ? `${HEADER_ITEM_CLASSES} ${SELECTED_OUTLINE}` : HEADER_ITEM_CLASSES;
}
