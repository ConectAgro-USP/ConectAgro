// fundo, borda e raio de todo cartão, sem sombra
export const CARD_SURFACE = "rounded-3xl border border-stone-300 bg-white";

// o canto da aba acompanha o raio de dentro da borda do cartão
export const CARD_TAB =
  "absolute top-0 right-0 rounded-tr-[calc(var(--radius-3xl)-1px)] rounded-bl-2xl px-5 " +
  "py-1.5 text-lg font-bold text-white";

// a faixa cinza de baixo do cartão, com os cantos de baixo no raio do cartão
export const CARD_FOOTER =
  "rounded-b-[calc(var(--radius-3xl)-1px)] border-t border-stone-200 bg-stone-100";
// a faixa com o recuo dos cartões de pessoas e de pedidos
export const CARD_FOOTER_PADDED = `${CARD_FOOTER} px-6 py-4 sm:px-10`;

// o botão que abre a parte de baixo do cartão e a parte que ele abre
export const CARD_TOGGLE =
  "inline-flex items-center gap-2 rounded-full px-4 py-2 text-lg hover:bg-white " +
  "focus-visible:outline-2 focus-visible:outline-lime-800";
export const CARD_PANEL = "mt-2 border-t border-stone-300 py-4";
