// a partir de 1024 px, a coluna de filtros à esquerda e a lista à direita
export const FILTER_LAYOUT =
  "lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start lg:gap-x-8";

// a partir de 1024 px, o título começa onde começa a lista
export const LIST_TITLE = "lg:col-start-2";

// presa no topo, rola sozinha se passar da tela, com folga para o foco
export const FILTER_COLUMN =
  "flex flex-col gap-4 pt-5 lg:sticky lg:top-4 lg:-mx-2 lg:max-h-[calc(100vh-2rem)] " +
  "lg:overflow-y-auto lg:px-2 lg:pt-6 lg:pb-2";
