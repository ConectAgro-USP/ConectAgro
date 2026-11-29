import { screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import type { PurchaseItem } from "../api/history";
import type { Sale } from "../api/sales";
import { jsonResponse } from "./helpers";

const mandioca: PurchaseItem = {
  product_public_id: "produto-1",
  product_name: "Mandioca",
  product_unit: "kg",
  quantity: 3,
  unit_price: "7.00",
  subtotal: "21.00",
};
export const pendingSale: Sale = {
  purchase_public_id: "compra-1",
  apartment_public_id: "predio-1",
  building_name: "Cond. Village Vila Verde",
  delivery_address: "Rua Quatro, 251 - Vila Verde, Rio Grande da Serra",
  delivery_zip_code: "09450000",
  manager_name: "Maria Silva",
  manager_cellphone: "11987654321",
  purchased_at: "2026-11-10T14:00:00Z",
  expected_delivery_date: "2026-11-20",
  status: "EM PROGRESSO",
  closed_at: null,
  total: "21.00",
  purchase_products: [mandioca],
};
export const deliveredSale: Sale = {
  ...pendingSale,
  purchase_public_id: "compra-2",
  apartment_public_id: "predio-2",
  building_name: "Edifício Jardim das Acácias",
  status: "ENTREGUE",
  closed_at: "2026-11-12T15:00:00Z",
};

export function salesOnPage(page: number, ...sales: Sale[]): Response {
  const totals = { realized_total: "0.00", expected_total: "0.00", counterparts: [] };
  return jsonResponse({ items: sales, total: 3, page, page_size: 1, total_pages: 3, ...totals });
}

// o estado que o leitor de tela anuncia na lista que tem o cartão
export function busy(card: HTMLElement): string | null {
  return card.closest("[aria-busy]")!.getAttribute("aria-busy");
}

export async function filterBy(user: UserEvent, status: string) {
  await user.click(screen.getByRole("button", { name: "Filtrar" }));
  await user.selectOptions(screen.getByLabelText("Status"), status);
}
