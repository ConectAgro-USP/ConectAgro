import type { Resident } from "../api/residents";

export const tita: Resident = {
  public_id: "morador-1",
  block: "B",
  unit: "132",
  link_status: "PENDENTE",
  // ainda é 31 de outubro em Brasília
  link_requested_at: "2026-11-01T02:00:00Z",
  user: { name: "Tita Russell", email: "tita@example.com", picture_url: null },
};

export const bia: Resident = {
  public_id: "morador-2",
  block: null,
  unit: "21",
  link_status: "PENDENTE",
  link_requested_at: "2026-11-10T14:00:00Z",
  user: { name: "Bia Lima", email: "bia@example.com", picture_url: null },
};

// depois da resposta do síndico a API não manda mais o e-mail
export const caio: Resident = {
  public_id: "morador-3",
  block: "A",
  unit: "14",
  link_status: "APROVADO",
  link_requested_at: "2026-10-20T14:00:00Z",
  user: { name: "Caio Nogueira", email: null, picture_url: null },
};

// os pedidos que sobem para a primeira página depois de uma resposta
export const dora: Resident = {
  ...bia,
  public_id: "morador-4",
  unit: "33",
  user: { name: "Dora Prado", email: "dora@example.com", picture_url: null },
};
export const edu: Resident = {
  ...bia,
  public_id: "morador-5",
  unit: "51",
  user: { name: "Edu Ramos", email: "edu@example.com", picture_url: null },
};
