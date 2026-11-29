import { within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { pageResponse } from "../test/helpers";
import { findCard as findFarmer, maria, pageOf as farmersPage, renderFarmers } from "../test/farmers";
import { findCard as findProduct, orange, productsResponse, renderProducts } from "../test/products";
import { findCard as findResident, renderResidents, tita } from "../test/residents";
import { findCard as findSale, pageOf, pendingSale, renderSales } from "../test/sales";

function expectAfter(first: HTMLElement, second: HTMLElement) {
  expect(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
}

describe("resumo dos cartões, depois das ações", () => {
  it("sale total comes after the sale buttons", async () => {
    renderSales(pageOf(pendingSale));
    const card = await findSale(pendingSale.building_name);

    const deliver = within(card).getByRole("button", { name: "Marcar como entregue" });
    const toggle = within(card).getByRole("button", { name: "Ver detalhes" });

    expectAfter(deliver, within(card).getByText("Valor combinado"));
    expectAfter(deliver, toggle);
    expect(within(card).queryByRole("group")).not.toBeInTheDocument();
  });

  it("sale details open under the sale total", async () => {
    renderSales(pageOf(pendingSale));
    const card = await findSale(pendingSale.building_name);

    await userEvent.click(within(card).getByRole("button", { name: "Ver detalhes" }));

    expectAfter(within(card).getByText("Valor combinado"), within(card).getByText("3 kg × R$ 7,00"));
  });

  it("product price comes after its buttons", async () => {
    renderProducts(productsResponse([orange]));
    const card = await findProduct("Laranja");

    const edit = within(card).getByRole("button", { name: "Editar" });

    expectAfter(edit, within(card).getByText("Valor", { exact: false }));
    expect(card).toHaveTextContent(/Valor\s*R\$ 4,99\s*por quilo/);
  });

  it("resident request date comes after the answer buttons", async () => {
    renderResidents(pageResponse([tita]));
    const card = await findResident("Tita Russell");

    const approve = within(card).getByRole("button", { name: "Aprovar" });

    expectAfter(approve, within(card).getByText("Pediu em", { exact: false }));
    expect(card).toHaveTextContent("Pediu em 31/10/2026");
  });

  it("farmer card products toggle stays last", async () => {
    renderFarmers(farmersPage([maria]));
    const card = await findFarmer("Maria S.");

    const buttons = within(card).getAllByRole("button");
    const toggle = within(card).getByRole("button", { name: "Ver produtos" });

    expect(buttons.at(-1)).toBe(toggle);
    expectAfter(within(card).getByText("2 produtos disponíveis"), toggle);
    expect(within(card).queryByRole("group")).not.toBeInTheDocument();
  });
});
