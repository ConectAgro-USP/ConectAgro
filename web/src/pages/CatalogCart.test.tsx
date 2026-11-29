import { screen } from "@testing-library/react";
import App from "../App";
import { item, storeCart, storedCart } from "../test/cart";
import { couve, feijao } from "../test/catalog";
import { fakeApi } from "../test/fakeApi";
import { anaAsManager, pageOf } from "../test/helpers";
import { renderPage } from "../test/render";

const ADD_FEIJAO = { name: "Adicionar Feijão carioca ao carrinho" };
const ADD_COUVE = { name: "Adicionar Couve ao carrinho" };

describe("Catalog, cart", () => {
  it("adds a product to the cart", async () => {
    fakeApi({ "GET /api/products": pageOf([feijao]) });
    const { user } = renderPage(<App />, { profile: anaAsManager });

    await user.click(await screen.findByRole("button", ADD_FEIJAO));

    expect(screen.getByText("No carrinho: 1 kg")).toBeVisible();
    expect(screen.getByRole("link", { name: "Carrinho, 1 item" })).toBeVisible();
    expect(storedCart()).toEqual([item("produto-1", 1, "9.00")]);
  });

  it("stops at the stock", async () => {
    // o feijão e mais 99 produtos, o limite de uma compra
    const others = Array.from({ length: 99 }, (_, n) => item(`produto-${n + 3}`));
    storeCart([item("produto-1", 29, "9.00"), ...others]);
    fakeApi({ "GET /api/products": pageOf([feijao, couve]) });
    const { user } = renderPage(<App />, { profile: anaAsManager });
    const add = await screen.findByRole("button", ADD_FEIJAO);

    expect(add).toBeEnabled();
    expect(screen.getByText("No carrinho: 29 kg")).toBeVisible();
    await user.click(add);

    expect(add).toBeDisabled();
    expect(screen.getByText("No carrinho: 30 kg")).toBeVisible();
    expect(screen.getByRole("link", { name: "Carrinho, 100 itens" })).toBeVisible();
    await user.click(screen.getByRole("button", ADD_COUVE));
    const full = "O carrinho já tem 100 produtos, o limite de uma compra";
    expect(screen.getByRole("alert")).toHaveTextContent(full);
    expect(storedCart()).toHaveLength(100);
  });
});
