import { screen, waitFor, within } from "@testing-library/react";
import { couve, feijao } from "../test/catalog";
import { fakeApi, type FakeApi, type Reply } from "../test/fakeApi";
import { anaAsBuyer, pageOf } from "../test/helpers";
import { interestsResponse, mandioca } from "../test/interests";
import { renderPage } from "../test/render";
import { Catalog } from "./Catalog";

const PRODUCTS = "GET /api/products";
const MY_INTERESTS = "GET /api/interests/me";
const SORTS = ["Mais relevantes", "Menor preço", "Validade mais longa", "Melhor avaliados"];
const FOLLOWS = Node.DOCUMENT_POSITION_FOLLOWING;

// o morador já escolheu o feijão, que ganha a marca na lista
function renderAsResident(products: Reply, url = "/") {
  const api = fakeApi({ [PRODUCTS]: products, [MY_INTERESTS]: interestsResponse([mandioca]) });
  return { api, ...renderPage(<Catalog />, { profile: anaAsBuyer("APROVADO"), url }) };
}

function asked(api: FakeApi, name: string): (string | null)[] {
  return api.to(PRODUCTS).map((sent) => sent.query.get(name));
}

describe("Catalog", () => {
  it("searches the catalog", async () => {
    const { api, user } = renderAsResident((sent) =>
      pageOf(sent.query.get("q") === "feijão" ? [feijao] : [feijao, couve]),
    );
    await screen.findByRole("link", { name: "Ver produto Couve" });
    const addToCart = screen.queryByRole("button", { name: /^Adicionar .* ao carrinho$/ });
    expect(addToCart).not.toBeInTheDocument();

    await user.type(screen.getByRole("searchbox", { name: "Buscar produto" }), "feijão");
    await user.click(screen.getByRole("button", { name: "Buscar" }));

    expect(await screen.findByText("1 produto")).toBeVisible();
    const title = screen.getByRole("heading", { level: 1 });
    expect(title).toHaveTextContent("Resultados para “feijão”");
    expect(asked(api, "q")).toEqual([null, "feijão"]);
    expect(screen.queryByRole("link", { name: "Ver produto Couve" })).not.toBeInTheDocument();
    expect(await screen.findByText("No seu interesse: 5 kg")).toBeVisible();
  });

  it("applies and removes a filter", async () => {
    const { api, user } = renderAsResident((sent) => {
      const filtered = sent.query.has("min_quantity") || sent.query.has("expiration_from");
      return pageOf(filtered ? [] : [feijao, couve]);
    });
    await screen.findByRole("link", { name: "Ver produto Couve" });

    await user.type(screen.getByLabelText("Quantidade mínima"), "2147483647");
    await user.click(screen.getByRole("button", { name: "Aplicar filtros" }));

    const none = "Nenhum produto encontrado com esses filtros.";
    expect(await screen.findByText(none)).toBeVisible();
    const day = "2100-01-01";
    await user.type(screen.getByLabelText("Vence depois de"), day);
    await user.click(screen.getByRole("button", { name: "Aplicar filtros" }));
    await user.click(screen.getByRole("button", { name: "Remover Quantidade mínima: 2147483647" }));
    await waitFor(() => expect(api.to(PRODUCTS)).toHaveLength(4));
    expect(await screen.findByText(none)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Remover Vence depois de 01/01/2100" }));
    expect(await screen.findByRole("link", { name: "Ver produto Couve" })).toBeVisible();
    expect(asked(api, "min_quantity")).toEqual([null, "2147483647", "2147483647", null, null]);
    expect(asked(api, "expiration_from")).toEqual([null, null, day, day, null]);
  });

  it("shows more products", async () => {
    const { api, user } = renderAsResident((sent) =>
      sent.query.get("page") === "2" ? pageOf([couve], 2, 2) : pageOf([feijao], 1, 2),
    );
    await screen.findByRole("link", { name: "Ver produto Feijão carioca" });

    await user.click(screen.getByRole("button", { name: "Mostrar mais produtos" }));

    expect(await screen.findByRole("link", { name: "Ver produto Couve" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Ver produto Feijão carioca" })).toBeVisible();
    expect(asked(api, "page")).toEqual(["1", "2"]);
    const more = screen.queryByRole("button", { name: "Mostrar mais produtos" });
    expect(more).not.toBeInTheDocument();
  });

  it("fixes an address edited by hand", async () => {
    const term = "a".repeat(200);
    const search = `q=${encodeURIComponent(`  ${term}${term}`)}&sort=banana`;
    const url = `/?${search}&min_quantity=1.5&expiration_from=2026-02-30`;
    const { api, user } = renderAsResident(pageOf([]), url);

    const found =
      `Nenhum produto encontrado para “${term}”. ` + "Confira a escrita ou busque outra palavra.";
    expect(await screen.findByText(found)).toBeVisible();
    expect(Object.fromEntries(api.to(PRODUCTS)[0].query)).toEqual({ q: term, page: "1" });
    const sort = screen.getByRole("group", { name: "Ordenar por" });
    const labels = within(sort).getAllByRole("button").map((button) => button.textContent);
    expect(labels).toEqual(SORTS);
    const relevance = within(sort).getByRole("button", { name: "Mais relevantes" });
    expect(relevance).toHaveAttribute("aria-pressed", "true");

    await user.click(within(sort).getByRole("button", { name: "Menor preço" }));
    await waitFor(() => expect(api.to(PRODUCTS)).toHaveLength(2));
    const message = screen.getByText(found);
    const clear = screen.getAllByRole("button", { name: "Limpar filtros" });
    // o botão que vem depois da mensagem, e não o da barra de filtros
    const after = (button: HTMLElement) => message.compareDocumentPosition(button) === FOLLOWS;
    await user.click(clear.find(after)!);

    expect(await screen.findByText("Nenhum produto disponível agora.")).toBeVisible();
    expect(asked(api, "sort")).toEqual([null, "lowest_price", "lowest_price"]);
    expect(asked(api, "q")).toEqual([term, term, null]);
  });
});
