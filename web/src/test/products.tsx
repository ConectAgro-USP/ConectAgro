import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { MyProduct, MyProductCounts } from "../api/products";
import { jsonResponse, pageBody } from "./helpers";

export const orange: MyProduct = {
  public_id: "produto-1",
  name: "Laranja",
  description: "Laranja pera",
  picture_url: "https://example.com/laranja.png",
  quantity: 12,
  is_available: true,
  unit_locked: false,
  price: "4.99",
  unit: "kg",
  expiration_date: "2030-10-25",
  farmer_public_id: "agricultor-1",
  created_at: "2026-11-12T12:00:00Z",
};

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// a contagem da API, feita aqui e não pela função da página
function countsOf(products: MyProduct[]): MyProductCounts {
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const soon = new Date(Date.parse(today) + WEEK_MS).toISOString().slice(0, 10);
  const listed = products.filter((item) => item.is_available && item.expiration_date >= today);
  const onSale = listed.filter((item) => item.quantity > 0);
  return {
    all: products.length,
    available: onSale.length,
    hidden: products.length - onSale.length,
    sold_out: listed.length - onSale.length,
    expiring_soon: onSale.filter((item) => item.expiration_date <= soon).length,
  };
}

export function productsResponse(products: MyProduct[], extra: object = {}): Response {
  return jsonResponse(pageBody(products, { counts: countsOf(products), ...extra }));
}

// a foto que o navegador entregaria depois de reduzir
export const SHRUNK = new Blob(["foto reduzida"], { type: "image/jpeg" });
export const UPLOADED_URL = "/api/products/produto-1/picture?v=0123456789ab";

// o jsdom não tem URL.createObjectURL, que a prévia usa
export function stubPreviews() {
  Object.assign(URL, { createObjectURL: vi.fn(() => "blob:foto"), revokeObjectURL: vi.fn() });
}

export function choosePicture(label = "Tirar ou escolher foto") {
  const file = new File(["foto"], "laranja.jpg", { type: "image/jpeg" });
  return userEvent.upload(screen.getByLabelText(label), file);
}

export async function openNewForm() {
  await userEvent.click(await screen.findByRole("button", { name: "Cadastrar produto" }));
}

export async function fillRequired(name: string) {
  await userEvent.type(screen.getByLabelText("Nome do produto"), name);
  await userEvent.type(screen.getByLabelText("Preço por quilo (R$)"), "4.99");
  await userEvent.type(screen.getByLabelText("Quantidade (kg)"), "12");
  fireEvent.change(screen.getByLabelText("Data de vencimento"), {
    target: { value: "2030-10-25" },
  });
}

export function save() {
  return userEvent.click(screen.getByRole("button", { name: "Salvar" }));
}
