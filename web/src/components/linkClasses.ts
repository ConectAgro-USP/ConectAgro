import { buttonClasses } from "./buttonClasses";

// o link verde no meio de uma frase
export const TEXT_LINK_CLASSES =
  "rounded font-bold text-lime-800 underline focus-visible:outline-2 focus-visible:outline-lime-800";

export type HomeLinkVariant = "primary" | "secondary";

// o link com cara de botão que volta à página principal
export function homeLinkClasses(variant: HomeLinkVariant = "primary"): string {
  return `flex items-center ${buttonClasses(variant)}`;
}
