import { screen, waitFor, within } from "@testing-library/react";
import type { Interest } from "../api/interests";
import { fakeApi, held, type Reply } from "../test/fakeApi";
import { anaAsBuyer, findCard, jsonResponse, SERVER_ERROR } from "../test/helpers";
import {
  abobora,
  interestIn,
  interestsResponse,
  mandioca,
  pageOfAll,
  removalsOf,
  removeCard,
  expectTotal,
  typeQuantity,
} from "../test/interests";
import { delivered, inPurchase } from "../test/productInterest";
import { renderPage } from "../test/render";
import { MyInterests } from "./MyInterests";

const LIST = "GET /api/interests/me";
const SAVE_MANDIOCA = "PATCH /api/interests/interesse-1";
const REMOVE = "DELETE /api/interests/interesse-1";
const SAVE_ABOBORA = "PATCH /api/interests/interesse-3";
const REFUSED = "Este interesse já está numa compra do prédio";
const IN_PURCHASE = "Incluído na compra de 20/11, entrega prevista 27/11";
const MORE = { name: "Mostrar mais interesses" };

// fora do total, um na compra, um entregue e um de produto fora de venda
const cenoura = { ...inPurchase, public_id: "interesse-4", product_name: "Cenoura" };
const alface = { ...delivered, public_id: "interesse-5", product_name: "Alface" };
const beterraba: Interest = {
  ...interestIn("Beterraba", 6),
  product_status: "Indisponível",
  product: { ...mandioca.product!, is_available: false },
};
const OTHERS = ["Couve", "Quiabo", "Rúcula", "Pepino", "Chuchu", "Inhame"];
const [couve, quiabo, rucula, pepino, chuchu, inhame] = OTHERS.map((name, index) =>
  interestIn(name, index + 10),
);

function renderInterests(list: Reply | Reply[], more: Record<string, Reply> = {}) {
  const api = fakeApi({ [LIST]: list, ...more });
  const page = renderPage(<MyInterests />, { profile: anaAsBuyer("APROVADO"), url: "/interesses" });
  return { api, ...page };
}

describe("MyInterests", () => {
  it("saves the quantity", async () => {
    const saved = { ...mandioca, quantity: 8 };
    const all = [mandioca, cenoura, alface, beterraba];
    const routes = { [SAVE_MANDIOCA]: jsonResponse(saved), ...removalsOf(cenoura, beterraba) };
    const later = held();
    const { api, user } = renderInterests([pageOfAll(1, all), later.reply], routes);
    const card = await findCard("Mandioca");
    expectTotal("R$ 22,50");
    expect(within(await findCard("Cenoura")).getByText("Na compra do prédio")).toBeVisible();
    await user.click(screen.getByRole("button", MORE));
    await typeQuantity(card, "8");

    await user.click(within(card).getByRole("button", { name: "Salvar" }));

    expect(await within(card).findByText("Quantidade atualizada")).toBeVisible();
    expectTotal("R$ 36,00");
    expect(api.to(SAVE_MANDIOCA).map((sent) => sent.body)).toEqual([{ quantity: 8, unit: "kg" }]);
    // a página 2 lida depois de salvar já tem a quantidade, sem somar de novo
    await later.release(pageOfAll(2, [saved, cenoura, alface, beterraba]));
    expect(within(await findCard("Alface")).getByText("Entregue")).toBeVisible();
    expectTotal("R$ 36,00");
    // o total não conta o da compra nem o fora de venda, e não cai sem eles
    await removeCard("Cenoura");
    await removeCard("Beterraba");
    expectTotal("R$ 36,00");
  });

  it("removes an interest", async () => {
    const all = [mandioca, abobora, couve, quiabo, rucula, pepino, chuchu, inhame];
    const left = (...gone: Interest[]) => all.filter((interest) => !gone.includes(interest));
    const repeated = held();
    const lists = [pageOfAll(1, all), pageOfAll(2, all), repeated.reply];
    const broken = jsonResponse({ detail: SERVER_ERROR }, 500);
    // a página depois da mantida traz o total da API, que outra aba mudou
    const next = pageOfAll(2, left(mandioca, quiabo), { estimated_total: "130.00" });
    const { api, user } = renderInterests(
      [...lists, next, broken],
      removalsOf(mandioca, abobora, quiabo),
    );
    const card = await findCard("Mandioca");
    await user.click(screen.getByRole("button", MORE));
    await findCard("Quiabo");
    expectTotal("R$ 180,00");
    await user.click(within(card).getByRole("button", { name: "Remover" }));
    expect(within(card).getByText("Remover o interesse em Mandioca?")).toBeVisible();
    expect(api.to(REMOVE)).toHaveLength(0);

    await user.click(within(card).getByRole("button", { name: "Remover" }));

    await waitFor(() => expect(card).not.toBeInTheDocument());
    expect(screen.getByRole("heading", { name: "Abóbora" })).toBeVisible();
    expectTotal("R$ 157,50");
    expect(api.to(REMOVE)).toHaveLength(1);
    // a página 2 vem de novo, e quem sai no caminho não volta nem no total
    await user.click(screen.getByRole("button", MORE));
    await removeCard("Quiabo");
    await repeated.release(pageOfAll(2, left(mandioca)));
    expect(await screen.findByRole("heading", { name: "Rúcula" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Quiabo" })).not.toBeInTheDocument();
    expectTotal("R$ 135,00");
    await user.click(screen.getByRole("button", MORE));
    await findCard("Pepino");
    expectTotal("R$ 130,00");
    await user.click(screen.getByRole("button", MORE));
    expect(await screen.findByRole("alert")).toHaveTextContent(SERVER_ERROR);
    expect(screen.getByRole("heading", { name: "Pepino" })).toBeVisible();
    // a escrita cala o erro da página, e o Mostrar mais volta
    await removeCard("Abóbora");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("button", MORE)).toBeVisible();
    expect(api.to(LIST).map((sent) => sent.query.get("page"))).toEqual(["1", "2", "2", "2", "3"]);
  });

  it("reads the interest again after a conflict", async () => {
    const bought = { ...abobora, purchase: inPurchase.purchase };
    // o cartão volta pelo produto, e o total sem o interesse comprado
    const { api, user } = renderInterests(
      (sent) => {
        if (sent.query.has("product_public_id")) return interestsResponse([bought]);
        if (sent.query.get("page_size") === "1") return interestsResponse([mandioca]);
        return interestsResponse([mandioca, abobora]);
      },
      { [SAVE_ABOBORA]: jsonResponse({ detail: REFUSED }, 409) },
    );
    const card = await findCard("Abóbora");
    expectTotal("R$ 45,00");
    await typeQuantity(card, "8");

    await user.click(within(card).getByRole("button", { name: "Salvar" }));

    expect(await within(card).findByRole("alert")).toHaveTextContent(REFUSED);
    expect(within(card).getByText(IN_PURCHASE)).toBeVisible();
    expect(within(card).queryByLabelText("Quantidade (kg)")).not.toBeInTheDocument();
    expectTotal("R$ 22,50");
    expect(api.to(LIST).map((sent) => Object.fromEntries(sent.query))).toEqual([
      { page: "1" },
      { page: "1", product_public_id: "produto-3" },
      { page: "1", page_size: "1" },
    ]);
  });
});
