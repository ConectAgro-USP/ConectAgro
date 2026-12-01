import { SELECTED_OUTLINE } from "./selection";

export const HEADER_FOCUS_CLASSES = "focus-visible:outline-2 focus-visible:outline-lime-800";
// ícone acima do rótulo, como na barra de baixo
const HEADER_ITEM_CLASSES =
  "flex h-14 min-w-14 shrink-0 flex-col items-center justify-center gap-1 rounded-2xl px-2 " +
  "text-xs font-bold whitespace-nowrap text-stone-700 hover:bg-stone-100 " +
  `aria-[current=page]:text-lime-900 ${HEADER_FOCUS_CLASSES}`;
export type HeaderSize = "regular" | "compact";

const LABEL_SIZES: Record<HeaderSize, string> = {
  regular: "xl:text-sm",
  // entre 1024 e 1279 px o rótulo menor deixa a linha cheia caber
  compact: "lg:text-[0.6875rem] xl:text-sm",
};

export function headerItemClasses(size: HeaderSize, isActive = false): string {
  const classes = `${HEADER_ITEM_CLASSES} ${LABEL_SIZES[size]}`;
  return isActive ? `${classes} ${SELECTED_OUTLINE}` : classes;
}
