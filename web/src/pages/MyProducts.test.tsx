import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fakeApi, held, noContent, type Reply } from "../test/fakeApi";
import { anaAsFarmer, findCard, jsonResponse, press, SERVER_ERROR } from "../test/helpers";
import type { MyProduct } from "../api/products";
import { orange, productsResponse } from "../test/products";
import { renderPage } from "../test/render";
import { MyProducts } from "./MyProducts";

const LIST = "GET /api/products/me";
const CHANGE = "PATCH /api/products/produto-1";
const REMOVE = "DELETE /api/products/produto-1";
const REMOVE_LEMON = "DELETE /api/products/produto-2";
const lemon = { ...orange, public_id: "produto-2", name: "Limão" };
// o relógio do teste para no último dia da validade, quando ainda vende
const lastDay = { ...orange, expiration_date: "2026-11-20" };
const paused = { ...lastDay, is_available: false };
const grape = { ...orange, public_id: "produto-3", name: "Uva", expiration_date: "2020-01-01" };
const fig = { ...orange, public_id: "produto-4", name: "Figo", quantity: 0 };
const ON_SALE = { all: 3, available: 1, hidden: 2, sold_out: 1, expiring_soon: 1 };
const PAUSED = { ...ON_SALE, available: 0, hidden: 3, expiring_soon: 0 };

function renderMyProducts(routes: Record<string, Reply | Reply[]>, products = [orange]) {
  const api = fakeApi({ [LIST]: productsResponse(products), ...routes });
  renderPage(<MyProducts />, { profile: anaAsFarmer, url: "/meus-produtos" });
  return api;
}

function tabsOf(): (string | null)[] {
  const tabs = within(screen.getByRole("group", { name: "Mostrar produtos" }));
  return tabs.getAllByRole("button").map((tab) => tab.textContent);
}

describe("MyProducts", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("pauses the sales", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime("2026-11-20T15:00:00Z");
    const api = renderMyProducts({
      [LIST]: [
        productsResponse([lastDay, grape, fig], { counts: ON_SALE }),
        productsResponse([paused, grape, fig], { counts: PAUSED }),
        productsResponse([lastDay], { counts: ON_SALE }),
      ],
      [CHANGE]: [jsonResponse(paused), jsonResponse(lastDay)],
    });
    const card = await findCard("Laranja");
    expect(within(card).getByText("Disponível")).toBeVisible();
    expect(tabsOf()).toEqual(["Todos3", "Disponíveis1", "Fora do catálogo2"]);

    await press(card, "Pausar vendas");

    expect(await within(card).findByText("Pausado")).toBeVisible();
    expect(tabsOf()).toEqual(["Todos3", "Disponíveis0", "Fora do catálogo3"]);
    expect(api.to(CHANGE).map((sent) => sent.body)).toEqual([{ is_available: false }]);
    await userEvent.click(screen.getByRole("button", { name: /^Fora do catálogo/ }));
    const hidden = await Promise.all(["Laranja", "Uva", "Figo"].map((name) => findCard(name)));
    const chips = hidden.map((item) => within(item).getByText(/^(Pausado|Vencido|Esgotado)$/));
    expect(chips.map((chip) => chip.textContent)).toEqual(["Pausado", "Vencido", "Esgotado"]);
    await press(hidden[0], "Retomar vendas");
    await waitFor(() => expect(hidden[0]).not.toBeInTheDocument());
    const bodies = [{ is_available: false }, { is_available: true }];
    expect(api.to(CHANGE).map((sent) => sent.body)).toEqual(bodies);
    await userEvent.click(screen.getByRole("button", { name: /^Disponíveis/ }));
    expect(within(await findCard("Laranja")).getByText("Disponível")).toBeVisible();
    const tabs = api.to(LIST).map((sent) => sent.query.get("availability"));
    expect(tabs).toEqual([null, "hidden", "available"]);
  });

  it("removes a product", async () => {
    const late = held();
    // a página 2 lida antes de remover traz a contagem velha
    const pageOf = (page: number, items: MyProduct[]) =>
      productsResponse([lemon, orange, fig], { page, page_size: 2, total_pages: 2, items });
    const api = renderMyProducts({
      [LIST]: [pageOf(1, [lemon, orange]), late.reply],
      [REMOVE]: noContent(),
      [REMOVE_LEMON]: [
        jsonResponse({ detail: SERVER_ERROR }, 500),
        jsonResponse({ detail: "Produto não encontrado" }, 404),
      ],
    });
    const card = await findCard("Laranja");
    expect(tabsOf()).toEqual(["Todos3", "Disponíveis2", "Fora do catálogo1"]);

    await press(card, "Remover");

    expect(within(card).getByText("Remover Laranja?")).toBeVisible();
    expect(api.to(LIST)).toHaveLength(1);
    expect(api.to(REMOVE)).toHaveLength(0);
    await userEvent.click(screen.getByRole("button", { name: "Mostrar mais produtos" }));
    await press(card, "Remover");

    await waitFor(() => expect(card).not.toBeInTheDocument());
    expect(api.to(REMOVE)).toHaveLength(1);
    expect(tabsOf()).toEqual(["Todos2", "Disponíveis1", "Fora do catálogo1"]);
    await late.release(pageOf(2, [fig]));
    expect(await findCard("Figo")).toBeVisible();
    expect(tabsOf()).toEqual(["Todos2", "Disponíveis1", "Fora do catálogo1"]);
    const lemonCard = await findCard("Limão");
    expect(lemonCard).toBeVisible();
    // o 500 mantém o painel aberto, e o 404 de quem saiu conta como removido
    await press(lemonCard, "Remover");
    await press(lemonCard, "Remover");
    expect(await within(lemonCard).findByRole("alert")).toHaveTextContent(SERVER_ERROR);
    await press(lemonCard, "Remover");
    await waitFor(() => expect(lemonCard).not.toBeInTheDocument());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(api.to(REMOVE_LEMON)).toHaveLength(2);
  });
});
