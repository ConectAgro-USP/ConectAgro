import { screen, waitFor } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import type { ProductDetail } from "../api/products";
import type { CartItem } from "../hooks/useCart";
import { address } from "../test/address";
import { storeCart, storedCart } from "../test/cart";
import { ALFACE, confirm, findQuantity, inCart, LARANJA, MANDIOCA } from "../test/cartPage";
import { fakeApi } from "../test/fakeApi";
import { anaAsManager, jsonResponse } from "../test/helpers";
import { renderPage } from "../test/render";
import { Cart } from "./Cart";

const PURCHASES = "POST /api/purchases";
const CHANGED = "Os produtos mudaram desde que você abriu o carrinho. Confira e confirme de novo.";
const PAUSED = "O agricultor pausou a venda, fica fora da compra";
const TOMATE = { ...MANDIOCA, public_id: "produto-4", name: "Tomate", is_available: false };
const PRICIER = { ...MANDIOCA, price: "22.00" };
const FEWER = { ...ALFACE, quantity: 3 };
const PER_UNIT: ProductDetail = { ...LARANJA, unit: "unidade" };

function answers(...products: ProductDetail[]): Response[] {
  return products.map((product) => jsonResponse(product));
}

// a lista de cada produto segue as leituras, uma por conferência
function renderChanging() {
  storeCart([inCart(TOMATE, 1), inCart(MANDIOCA, 2), inCart(ALFACE, 4), inCart(LARANJA, 1)]);
  const gone = jsonResponse({ detail: "Produto não encontrado" }, 404);
  const hidden = { ...FEWER, is_available: false };
  const api = fakeApi({
    "GET /api/products/produto-4": jsonResponse(TOMATE),
    "GET /api/products/produto-1": [...answers(MANDIOCA, PRICIER, PRICIER, PRICIER), gone],
    "GET /api/products/produto-2": answers(ALFACE, ALFACE, FEWER, FEWER, FEWER, hidden, FEWER),
    "GET /api/products/produto-3": answers(LARANJA, LARANJA, LARANJA, PER_UNIT),
    [PURCHASES]: jsonResponse({ public_id: "compra-1" }, 201),
  });
  const options = { profile: anaAsManager, url: "/carrinho", path: "/carrinho" };
  return { api, ...renderPage(<Cart />, options) };
}

async function confirmAgain(user: UserEvent) {
  await user.click(screen.getByRole("button", { name: "Confirmar compra" }));
  await stopped();
}

async function stopped() {
  expect(await screen.findByRole("alert")).toHaveTextContent(CHANGED);
  await screen.findByRole("button", { name: "Confirmar compra" });
}

describe("Cart changed", () => {
  // cada confirmação acha uma mudança só, e o tomate segue pausado
  it("stops when a product changed", async () => {
    const { api, user } = renderChanging();
    await findQuantity("Mandioca");
    expect(screen.getAllByText(PAUSED)).toHaveLength(1);

    await confirm(user);
    await stopped();
    expect(document.body).toHaveTextContent(/Total\s*R\$\s62,50/);
    await confirmAgain(user);
    expect(await findQuantity("Alface")).toHaveValue(3);
    await confirmAgain(user);
    const perUnit = screen.getByRole("spinbutton", { name: "Quantidade de Laranja em unidades" });
    expect(perUnit).toHaveAccessibleDescription(/A unidade mudou de quilo para unidade/);
    expect(storedCart()).toContainEqual(inCart(PER_UNIT, 1));
    await confirmAgain(user);
    const gone = "1 produto saiu do catálogo e foi tirado do carrinho";
    expect(screen.getByText(gone)).toBeVisible();
    const ids = (storedCart() as CartItem[]).map((stored) => stored.productPublicId);
    expect(ids).toEqual(["produto-4", "produto-2", "produto-3"]);
    await confirmAgain(user);
    expect(screen.getAllByText(PAUSED)).toHaveLength(2);
    await confirmAgain(user);
    expect(screen.getAllByText(PAUSED)).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Confirmar compra" }));

    await waitFor(() => expect(address()).toBe("/compras"));
    expect(api.to(PURCHASES).map((sent) => sent.body)).toEqual([
      {
        expected_delivery_date: "2099-12-01",
        items: [
          { product_public_id: "produto-2", quantity: 3, unit_price: "3.50", unit: "kg" },
          { product_public_id: "produto-3", quantity: 1, unit_price: "4.50", unit: "unidade" },
        ],
      },
    ]);
  });
});
