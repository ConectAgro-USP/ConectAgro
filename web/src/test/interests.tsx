import { waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Interest } from "../api/interests";
import { noContent } from "./fakeApi";
import { findCard, jsonResponse, pageBody } from "./helpers";

export const mandioca: Interest = {
  public_id: "interesse-1",
  buyer_public_id: "morador-1",
  product_public_id: "produto-1",
  product_name: "Mandioca",
  product_status: "Disponível",
  quantity: 5,
  created_at: "2026-11-20T12:00:00Z",
  updated_at: null,
  purchase: null,
  product: {
    picture_url: null,
    price: "4.50",
    unit: "kg",
    quantity: 20,
    expiration_date: "2099-12-10",
    is_available: true,
    farmer: { public_id: "agricultor-1", short_name: "João S.", farm_name: "Sítio Borba" },
  },
};
export const abobora: Interest = {
  ...mandioca,
  public_id: "interesse-3",
  product_public_id: "produto-3",
  product_name: "Abóbora",
};

const TOTAL_TEXT = String.raw`Total estimado\s*Soma dos interesses abertos em produtos à venda\.`;
const FINAL_TEXT = String.raw`\s*O valor final sai na compra do prédio\.\s*`;

// o valor que a página mostra logo depois da explicação do total
export function expectTotal(money: string) {
  const amount = money.replace("R$ ", String.raw`R\$\s`);
  expect(document.body).toHaveTextContent(new RegExp(TOTAL_TEXT + FINAL_TEXT + amount));
}

// a soma da API, aberto e à venda, feita aqui e não pela função da página
function apiTotal(interests: Interest[]): string {
  let cents = 0;
  for (const { purchase, product, product_status, quantity } of interests) {
    if (purchase === null && product !== null && product_status === "Disponível") {
      cents += Math.round(Number(product.price) * 100) * quantity;
    }
  }
  return (cents / 100).toFixed(2);
}

function interestsPage(interests: Interest[], extra: object = {}) {
  return pageBody(interests, { estimated_total: apiTotal(interests), ...extra });
}

export function interestsResponse(interests: Interest[], extra: object = {}): Response {
  return jsonResponse(interestsPage(interests, extra));
}

export function interestIn(name: string, id: number): Interest {
  const ids = { public_id: `interesse-${id}`, product_public_id: `produto-${id}` };
  return { ...mandioca, ...ids, product_name: name };
}

export function pageOfAll(page: number, all: Interest[], extra: object = {}): Response {
  const pages = { page, page_size: 2, total: all.length, total_pages: Math.ceil(all.length / 2) };
  const items = all.slice((page - 1) * 2, page * 2);
  return jsonResponse({ ...interestsPage(all, { ...pages, ...extra }), items });
}

export function removalsOf(...interests: Interest[]): Record<string, Response> {
  const route = (interest: Interest) => `DELETE /api/interests/${interest.public_id}`;
  return Object.fromEntries(interests.map((interest) => [route(interest), noContent()]));
}

export async function removeCard(name: string) {
  const card = await findCard(name);
  await userEvent.click(within(card).getByRole("button", { name: "Remover" }));
  await userEvent.click(within(card).getByRole("button", { name: "Remover" }));
  await waitFor(() => expect(card).not.toBeInTheDocument());
}

export async function typeQuantity(card: HTMLElement, value: string) {
  const field = within(card).getByLabelText("Quantidade (kg)");
  await userEvent.clear(field);
  await userEvent.type(field, value);
}
