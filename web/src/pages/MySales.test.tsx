import { screen, waitFor, within } from "@testing-library/react";
import type { Sale } from "../api/sales";
import { fakeApi, held, type Reply } from "../test/fakeApi";
import { anaAsFarmer, findCard, jsonResponse, press, SERVER_ERROR } from "../test/helpers";
import { salesPage } from "../test/home";
import { renderPage } from "../test/render";
import { busy, deliveredSale, filterBy, pendingSale, salesOnPage } from "../test/sales";
import { MySales } from "./MySales";

const SALES = "GET /api/farmers/me/sales";
const STATUS = "PATCH /api/purchases/compra-1/parts/me/status";
const VILLAGE = "Cond. Village Vila Verde";
const ACACIAS = "Edifício Jardim das Acácias";
const QUESTION = "Cancelar esta venda?";
const OLDER = { name: "Mostrar pedidos mais antigos" };
const closedAt = deliveredSale.closed_at;

function renderSales(sales: Reply | Reply[], more: Record<string, Reply> = {}) {
  const api = fakeApi({ [SALES]: sales, ...more });
  const page = renderPage(<MySales />, { profile: anaAsFarmer, url: "/vendas" });
  return { api, ...page };
}

function closed(status: Sale["status"]): Sale {
  return { ...pendingSale, status, closed_at: closedAt };
}

function broken() {
  return jsonResponse({ detail: SERVER_ERROR }, 500);
}

describe("MySales", () => {
  it("marks the sale as delivered", async () => {
    const older = held();
    const reread = [salesOnPage(1, closed("ENTREGUE")), salesOnPage(2, deliveredSale)];
    const { api, user } = renderSales(
      [salesOnPage(1, pendingSale), older.reply, broken(), ...reread],
      { [STATUS]: jsonResponse({}) },
    );
    const card = await findCard(VILLAGE);
    await user.click(screen.getByRole("button", OLDER));
    // só a primeira página troca a lista, a seguinte não a deixa ocupada
    expect(busy(card)).toBe("false");
    await older.release(salesOnPage(2, deliveredSale));
    await user.click(await screen.findByRole("button", OLDER));
    expect(await screen.findByRole("alert")).toHaveTextContent(SERVER_ERROR);

    await press(card, "Marcar como entregue");
    await press(card, "Confirmar entrega");

    // as duas páginas na tela voltam juntas, e o aviso da que falhou sai
    expect(await within(card).findByText("Entregue")).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: ACACIAS })).toBeVisible();
    expect(api.to(STATUS).map((sent) => sent.body)).toEqual([{ status: "ENTREGUE" }]);
    const pages = api.to(SALES).map((sent) => sent.query.get("page"));
    expect(pages).toEqual(["1", "2", "3", "1", "2"]);
  });

  it("cancels the sale only after the confirmation", async () => {
    const reread = held();
    const { api, user } = renderSales(
      [salesPage([pendingSale, deliveredSale]), reread.reply, salesPage([closed("CANCELADA")])],
      { [STATUS]: jsonResponse({}) },
    );
    const card = await findCard(VILLAGE);

    await press(card, "Cancelar venda");
    await press(card, "Voltar");

    expect(within(card).queryByText(QUESTION)).not.toBeInTheDocument();
    expect(api.to(SALES)).toHaveLength(1);
    expect(api.to(STATUS)).toHaveLength(0);
    await press(card, "Cancelar venda");
    expect(within(card).getByText(QUESTION)).toBeVisible();
    expect(api.to(STATUS)).toHaveLength(0);
    await press(card, "Cancelar venda");
    // a releitura do cartão chega depois do filtro, e a lista filtrada fica
    await waitFor(() => expect(api.to(SALES)).toHaveLength(2));
    await filterBy(user, "Cancelada");

    expect(await within(card).findByText("Cancelada")).toBeVisible();
    await reread.release(salesPage([closed("CANCELADA"), deliveredSale]));
    expect(screen.queryByRole("heading", { name: ACACIAS })).not.toBeInTheDocument();
    expect(api.to(STATUS).map((sent) => sent.body)).toEqual([{ status: "CANCELADA" }]);
  });

  it("filters by status", async () => {
    const filtered = held();
    const { api, user } = renderSales([salesPage([pendingSale]), filtered.reply, broken()]);
    const village = await findCard(VILLAGE);
    expect(busy(village)).toBe("false");

    await filterBy(user, "Entregue");

    // a lista antiga fica na tela, ocupada, até a do filtro chegar
    expect(busy(village)).toBe("true");
    expect(screen.getByText("Carregando...")).toBeVisible();
    await filtered.release(salesPage([deliveredSale]));
    expect(busy(await findCard(ACACIAS))).toBe("false");
    expect(screen.queryByRole("heading", { name: VILLAGE })).not.toBeInTheDocument();
    // o filtro que falha tira da tela a lista do anterior
    await user.selectOptions(screen.getByLabelText("Status"), "Cancelada");
    expect(await screen.findByRole("alert")).toHaveTextContent(SERVER_ERROR);
    expect(screen.queryByRole("heading", { name: ACACIAS })).not.toBeInTheDocument();
    const asked = api.to(SALES).map((sent) => Object.fromEntries(sent.query));
    expect(asked).toEqual([
      { page: "1" },
      { page: "1", status: "ENTREGUE" },
      { page: "1", status: "CANCELADA" },
    ]);
  });

  it("ignores the answer of the old filter", async () => {
    const [firstPage, toDeliver] = [held(), held()];
    const { user } = renderSales([firstPage.reply, toDeliver.reply, salesPage([deliveredSale])]);
    await filterBy(user, "A entregar");
    await user.selectOptions(screen.getByLabelText("Status"), "Entregue");
    await findCard(ACACIAS);

    // a página e a falha dos filtros antigos chegam depois
    await firstPage.release(salesPage([pendingSale]));
    await toDeliver.release(broken());

    expect(screen.queryByRole("heading", { name: VILLAGE })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: ACACIAS })).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
