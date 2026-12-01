import { screen, within } from "@testing-library/react";
import type { ProductDetail } from "../api/products";
import type { CartItem } from "../hooks/useCart";
import { changeInAnotherTab, storeCart, storedCart } from "../test/cart";
import {
  ALFACE,
  findQuantity,
  groupOf,
  inCart,
  JOAO,
  LARANJA,
  lineOf,
  MANDIOCA,
  quantityOf,
} from "../test/cartPage";
import { fakeApi, held, type Reply } from "../test/fakeApi";
import { anaAsManager, jsonResponse } from "../test/helpers";
import { renderPage } from "../test/render";
import { Cart } from "./Cart";

const MANDIOCA_READ = "GET /api/products/produto-1";
const THREE = [inCart(MANDIOCA, 12), inCart(ALFACE, 4), inCart(LARANJA, 1)];
// sem preço, para o total não mudar, e com eles o carrinho passa de 10
const FREE = Array.from({ length: 8 }, (_, n) => ({
  ...MANDIOCA,
  public_id: `gratis-${n + 1}`,
  name: `Grátis ${n + 1}`,
  price: "0.00",
}));
const COUVE: ProductDetail = { ...MANDIOCA, public_id: "produto-4", name: "Couve" };

const pathOf = (product: ProductDetail) => `/api/products/${product.public_id}`;

function sorted(paths: string[]): string[] {
  return [...paths].sort((left, right) => left.localeCompare(right));
}

function renderCart(items: CartItem[], more: Record<string, Reply | Reply[]> = {}) {
  storeCart(items);
  const products: ProductDetail[] = [MANDIOCA, ALFACE, LARANJA, COUVE, ...FREE];
  const routes = products.map((product) => [`GET ${pathOf(product)}`, jsonResponse(product)]);
  const api = fakeApi({ ...Object.fromEntries(routes), ...more });
  const options = { profile: anaAsManager, url: "/carrinho", path: "/carrinho" };
  return { api, ...renderPage(<Cart />, options) };
}

describe("Cart", () => {
  it("follows the quantity typed", async () => {
    const { api, user } = renderCart([...THREE, ...FREE.map((free) => inCart(free, 1))]);
    expect(screen.getByText("Conferindo os produtos...")).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    const quantity = await findQuantity("Mandioca");
    const asked = api.sent.map((sent) => sent.path);
    expect(sorted(asked)).toEqual(sorted([MANDIOCA, ALFACE, LARANJA, ...FREE].map(pathOf)));
    expect(groupOf("Maria F.")).toContainElement(lineOf("Laranja"));
    expect(lineOf("Mandioca")).toHaveTextContent(/R\$\s240,00/);
    expect(document.body).toHaveTextContent(/Total\s*R\$\s258,50/);

    await user.clear(quantity);
    expect(document.body).toHaveTextContent(/Total\s*R\$\s18,50/);
    await user.type(quantity, "10");

    expect(lineOf("Mandioca")).toHaveTextContent(/R\$\s200,00/);
    expect(document.body).toHaveTextContent(/Total\s*R\$\s218,50/);
    expect(storedCart()).toContainEqual(inCart(MANDIOCA, 10));
  });

  it("removes and gives a product back", async () => {
    const recheck = held();
    const { api, user } = renderCart(THREE, {
      [MANDIOCA_READ]: [jsonResponse(MANDIOCA), recheck.reply],
    });
    await findQuantity("Mandioca");

    await user.click(screen.getByRole("button", { name: "Remover Mandioca" }));

    const removed = screen.getByText("Mandioca saiu do carrinho").closest("li")!;
    expect(within(groupOf(JOAO)).getAllByRole("listitem")[0]).toBe(removed);
    expect(storedCart()).toEqual([inCart(ALFACE, 4), inCart(LARANJA, 1)]);
    await user.click(within(removed).getByRole("button", { name: /^Desfazer/ }));

    expect(quantityOf("Mandioca")).toHaveValue(12);
    expect(within(groupOf(JOAO)).getAllByRole("listitem")[0]).toBe(lineOf("Mandioca"));
    expect(storedCart()).toContainEqual(inCart(MANDIOCA, 12));
    changeInAnotherTab([...(storedCart() as CartItem[]), inCart(COUVE, 2)]);
    await user.click(screen.getByRole("button", { name: "Remover Mandioca" }));
    await recheck.release(jsonResponse({ detail: "Produto não encontrado" }, 404));

    expect(await findQuantity("Couve")).toHaveValue(2);
    expect(api.to("GET /api/products/produto-4")).toHaveLength(1);
    expect(screen.getByText("Mandioca saiu do carrinho")).toBeVisible();
    expect(screen.getByRole("button", { name: "Desfazer, devolver Mandioca" })).toBeVisible();
  });
});
