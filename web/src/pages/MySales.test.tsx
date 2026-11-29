import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";
import type { PurchaseItem } from "../api/history";
import type { ProfileRead } from "../api/profiles";
import type { Sale } from "../api/sales";
import {
  ana,
  anaAsManager,
  fakeAuth,
  jsonResponse,
  renderWithAuth,
  stubFetch,
  stubSilentApi,
} from "../test/helpers";
import { MySales } from "./MySales";

const farmer: ProfileRead = {
  ...ana,
  profile_type: "farmer",
  farmer: { public_id: "agricultor-1", farm_name: "Sítio Boa Vista", zip_code: "01310200" },
};

const mandioca: PurchaseItem = {
  product_public_id: "produto-1",
  product_name: "Mandioca",
  product_unit: "kg",
  quantity: 3,
  unit_price: "7.00",
  subtotal: "21.00",
};
const laranja: PurchaseItem = {
  product_public_id: "produto-2",
  product_name: "Laranja",
  product_unit: "kg",
  quantity: 2,
  unit_price: "9.00",
  subtotal: "18.00",
};
const sale: Sale = {
  purchase_public_id: "compra-1",
  apartment_public_id: "predio-1",
  building_name: "Cond. Village Vila Verde",
  delivery_address: null,
  delivery_zip_code: "09450000",
  manager_name: "Maria Silva",
  manager_cellphone: null,
  purchased_at: "2026-11-10T14:00:00Z",
  expected_delivery_date: "2026-11-20",
  status: "EM PROGRESSO",
  closed_at: null,
  total: "39.00",
  purchase_products: [mandioca, laranja],
};
const otherBuildingSale: Sale = {
  ...sale,
  purchase_public_id: "compra-2",
  apartment_public_id: "predio-2",
  building_name: "Edifício Jardim das Acácias",
};
const buildings = [
  { public_id: "predio-1", name: "Cond. Village Vila Verde" },
  { public_id: "predio-2", name: "Edifício Jardim das Acácias" },
];

function pageOf(...sales: Sale[]): Response {
  return jsonResponse({
    items: sales,
    page: 1,
    total_pages: 1,
    realized_total: "21.00",
    expected_total: "39.00",
    counterparts: buildings,
  });
}

function renderSales(...responses: Response[]) {
  const fetchMock = stubFetch(...responses);
  renderWithAuth(<MySales />, fakeAuth({ user: farmer }));
  return fetchMock;
}

async function findCard(building: string): Promise<HTMLElement> {
  const title = await screen.findByRole("heading", { name: building });
  return title.closest("li")!;
}

describe("MySales", () => {
  it("asks for the sales of the farmer", async () => {
    const fetchMock = renderSales(pageOf(sale));

    await findCard("Cond. Village Vila Verde");
    expect(screen.getByRole("heading", { name: "Minhas vendas" })).toBeInTheDocument();
    expect(fetchMock.mock.calls[0][0]).toBe("/api/farmers/me/sales?page=1");
  });

  it("shows the building, the products, the date, the status and the total of a sale", async () => {
    renderSales(pageOf(sale));

    const card = await findCard("Cond. Village Vila Verde");

    expect(within(card).getByText("Mandioca e Laranja")).toBeVisible();
    expect(within(card).getByText("A entregar")).toBeVisible();
    expect(card).toHaveTextContent(/Data do pedido:\s*10\/11/);
    expect(card).toHaveTextContent(/Valor combinado\s*R\$ 39,00/);
  });

  it("names the totals after what is delivered and what is pending", async () => {
    renderSales(pageOf(sale));

    expect(await screen.findByText("Total entregue")).toBeInTheDocument();
    expect(screen.getByText("Total a entregar")).toBeInTheDocument();
  });

  it("opens the items of a sale", async () => {
    renderSales(pageOf(sale));
    const card = await findCard("Cond. Village Vila Verde");

    await userEvent.click(within(card).getByRole("button", { name: "Ver detalhes" }));

    expect(within(card).getByText("3 kg × R$ 7,00")).toBeVisible();
    expect(card).toHaveTextContent(/Mandioca\s*3 kg × R\$ 7,00\s*R\$ 21,00/);
    expect(card).toHaveTextContent(/Laranja\s*2 kg × R\$ 9,00\s*R\$ 18,00/);
  });

  it("filters the sales by building", async () => {
    const fetchMock = renderSales(pageOf(sale, otherBuildingSale), pageOf(otherBuildingSale));
    await userEvent.click(await screen.findByRole("button", { name: "Filtrar" }));

    await userEvent.selectOptions(screen.getByLabelText("Prédio"), "Edifício Jardim das Acácias");

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(fetchMock.mock.calls[1][0]).toBe(
      "/api/farmers/me/sales?page=1&apartment_public_id=predio-2",
    );
  });

  it("shows when the sale is expected to be delivered", async () => {
    renderSales(pageOf(sale));

    const card = await findCard("Cond. Village Vila Verde");

    expect(card).toHaveTextContent(/Entrega prevista:\s*20\/11/);
  });

  it("invites the farmer without sales to the home", async () => {
    renderSales(pageOf());

    expect(
      await screen.findByText(
        "Você ainda não fez vendas, confira a página inicial e ofereça os seus produtos hoje",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ir para a página inicial" })).toBeInTheDocument();
  });

  it("opens at /vendas for the farmer", async () => {
    stubFetch(pageOf(sale));
    renderWithAuth(<App />, fakeAuth({ user: farmer }), "/vendas");

    expect(await screen.findByRole("heading", { name: "Minhas vendas" })).toBeInTheDocument();
  });

  it("tells a manager at /vendas there is no access, without calling the API", () => {
    const fetchMock = stubSilentApi();
    renderWithAuth(<App />, fakeAuth({ user: anaAsManager }), "/vendas");

    const title = screen.getByRole("heading", { name: "Você não tem acesso a esta página" });
    expect(title).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
