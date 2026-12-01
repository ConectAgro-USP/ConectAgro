import { screen, waitFor } from "@testing-library/react";
import type { CartItem } from "../hooks/useCart";
import { address } from "../test/address";
import { storeCart, storedCart } from "../test/cart";
import { ALFACE, confirm, findQuantity, inCart, LARANJA, MANDIOCA } from "../test/cartPage";
import { fakeApi, type Reply } from "../test/fakeApi";
import { anaAsManager, jsonResponse, SERVER_ERROR } from "../test/helpers";
import { renderApp, renderPage } from "../test/render";
import { Cart } from "./Cart";

const ME = "GET /api/profiles/me";
const MANDIOCA_READ = "GET /api/products/produto-1";
const ALFACE_READ = "GET /api/products/produto-2";
const LARANJA_READ = "GET /api/products/produto-3";
const PURCHASES = "POST /api/purchases";
const RETRY = { name: "Tentar de novo" };
const created = () => jsonResponse({ public_id: "compra-1" }, 201);
const failed = () => jsonResponse({ detail: SERVER_ERROR }, 500);
const SHORT = "O produto Mandioca não tem a quantidade pedida";

function renderCart(items: CartItem[], routes: Record<string, Reply | Reply[]>) {
  storeCart(items);
  const api = fakeApi(routes);
  const options = { profile: anaAsManager, url: "/carrinho", path: "/carrinho" };
  return { api, ...renderPage(<Cart />, options) };
}

describe("Cart submit", () => {
  it("confirms the purchase", async () => {
    const { api, user } = renderCart([inCart(MANDIOCA, 12), inCart(LARANJA, 1)], {
      [MANDIOCA_READ]: jsonResponse(MANDIOCA),
      [LARANJA_READ]: jsonResponse(LARANJA),
      [PURCHASES]: created(),
    });
    await findQuantity("Mandioca");

    await confirm(user);

    await waitFor(() => expect(address()).toBe("/compras"));
    expect(api.to(PURCHASES).map((sent) => sent.body)).toEqual([
      {
        expected_delivery_date: "2099-12-01",
        items: [
          { product_public_id: "produto-1", quantity: 12, unit_price: "20.00", unit: "kg" },
          { product_public_id: "produto-3", quantity: 1, unit_price: "4.50", unit: "kg" },
        ],
      },
    ]);
    expect(storedCart()).toBeNull();
  });

  it("explains the price and the stock that changed", async () => {
    const stored = { ...inCart(ALFACE, 9), unitPrice: "3.00" };
    renderCart([stored], { [ALFACE_READ]: jsonResponse(ALFACE) });

    const quantity = await findQuantity("Alface");

    expect(quantity).toHaveValue(4);
    expect(quantity).toHaveAccessibleDescription(/O preço mudou de R\$\s3,00 para R\$\s3,50/);
    expect(quantity).toHaveAccessibleDescription(
      /Você tinha pedido 9 kg, a quantidade foi ajustada ao estoque/,
    );
    expect(storedCart()).toEqual([inCart(ALFACE, 4)]);
  });

  it("shows why the purchase was refused", async () => {
    storeCart([inCart(MANDIOCA, 2)]);
    const api = fakeApi({
      [ME]: jsonResponse(anaAsManager),
      [MANDIOCA_READ]: [failed(), failed(), jsonResponse(MANDIOCA)],
      [PURCHASES]: jsonResponse({ detail: SHORT }, 409),
    });
    const { user } = renderApp("/carrinho");
    expect(await screen.findByRole("alert")).toHaveTextContent(SERVER_ERROR);
    expect(api.to(ME)).toHaveLength(1);
    expect(storedCart()).toEqual([inCart(MANDIOCA, 2)]);
    await user.click(screen.getByRole("button", RETRY));
    expect(await screen.findByRole("alert")).toHaveTextContent(SERVER_ERROR);
    expect(api.to(MANDIOCA_READ)).toHaveLength(2);
    expect(api.to(ME)).toHaveLength(1);
    await user.click(screen.getByRole("button", RETRY));
    await findQuantity("Mandioca");

    await confirm(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(SHORT);
    expect(api.to(PURCHASES)).toHaveLength(1);
    expect(api.to(MANDIOCA_READ)).toHaveLength(5);
    expect(storedCart()).toEqual([inCart(MANDIOCA, 2)]);
  });
});
