// anel acima dos filhos, e quem tem borda deve trocar a cor dela também
const OUTLINE_LAYER =
  "relative after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] ";
export const SELECTED_OUTLINE =
  OUTLINE_LAYER + "after:ring-2 after:ring-inset after:ring-lime-800";
export const CHECKED_OUTLINE =
  OUTLINE_LAYER +
  "has-checked:after:ring-2 has-checked:after:ring-inset has-checked:after:ring-lime-800";
export const EXPANDED_OUTLINE =
  OUTLINE_LAYER +
  "aria-expanded:after:ring-2 aria-expanded:after:ring-inset aria-expanded:after:ring-lime-800";
