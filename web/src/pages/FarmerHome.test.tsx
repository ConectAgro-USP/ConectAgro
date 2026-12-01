import { screen, within } from "@testing-library/react";
import { fakeApi } from "../test/fakeApi";
import { anaAsFarmer, jsonResponse } from "../test/helpers";
import { NO_REVIEWS, salesPage } from "../test/home";
import { orange, productsResponse } from "../test/products";
import { renderPage } from "../test/render";
import { pendingSale } from "../test/sales";
import { FarmerHome } from "./FarmerHome";

const SALES = "GET /api/farmers/me/sales";
const MY_PRODUCTS = "GET /api/products/me";
const REVIEWS = "GET /api/farmers/me/reviews";
const COUNTS = { counts: { all: 9, available: 5, hidden: 4, sold_out: 3, expiring_soon: 2 } };
const BUILDINGS = ["Cond. Village Vila Verde", "Res. Acácias", "Ed. Ipê", "Ed. Primavera"];

function renderHome(sales: Response, products: Response) {
  const api = fakeApi({
    [SALES]: sales,
    [MY_PRODUCTS]: products,
    [REVIEWS]: jsonResponse(NO_REVIEWS),
  });
  return { api, ...renderPage(<FarmerHome />, { profile: anaAsFarmer }) };
}

describe("FarmerHome", () => {
  it("shows what there is to deliver", async () => {
    const sales = BUILDINGS.map((name, n) => ({
      ...pendingSale,
      purchase_public_id: `compra-${n}`,
      building_name: name,
    }));
    const { api } = renderHome(salesPage(sales, 24, "119.00"), productsResponse([orange], COUNTS));

    const summary = await screen.findByRole("region", { name: "Vendas a entregar" });

    expect(await within(summary).findByText(/para entregar/)).toHaveTextContent(
      "24 vendas para entregar, R$ 119,00 a receber.",
    );
    const next = within(summary).getAllByRole("link", { name: /Entrega prevista/ });
    expect(next).toHaveLength(3);
    for (const [n, link] of next.entries()) {
      expect(link).toHaveTextContent(`${BUILDINGS[n]}Entrega prevista 20/11R$ 21,00`);
      expect(link).toHaveAttribute("href", "/vendas");
    }
    expect(within(summary).getByRole("link", { name: "Ver todas as vendas" })).toHaveAttribute(
      "href",
      "/vendas",
    );
    const products = screen.getByRole("region", { name: "Seus produtos" });
    const terms = await within(products).findAllByRole("term");
    const values = within(products).getAllByRole("definition");
    expect(terms.map((term, n) => [term.textContent, values[n].textContent])).toEqual([
      ["Disponíveis", "5"],
      ["Esgotados", "3"],
      ["Vencem em até 7 dias", "2"],
    ]);
    expect(within(products).getByRole("link", { name: "Ver meus produtos" })).toHaveAttribute(
      "href",
      "/meus-produtos",
    );
    expect(screen.getByRole("link", { name: "Cadastrar produto" })).toHaveAttribute(
      "href",
      "/meus-produtos?novo=1",
    );
    const asked = (route: string) => Object.fromEntries(api.to(route)[0].query);
    expect(asked(SALES)).toEqual({ page: "1", status: "EM PROGRESSO", sort: "delivery" });
    expect(asked(MY_PRODUCTS)).toEqual({ page: "1", page_size: "1" });
    expect(api.to(REVIEWS)).toHaveLength(1);
  });

  it("invites to the first product", async () => {
    renderHome(salesPage([]), productsResponse([]));

    const invite = await screen.findByRole("link", { name: "Cadastrar primeiro produto" });

    expect(invite).toHaveAttribute("href", "/meus-produtos?novo=1");
    expect(screen.queryByRole("link", { name: "Cadastrar produto" })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Seus produtos" })).not.toBeInTheDocument();
  });
});
