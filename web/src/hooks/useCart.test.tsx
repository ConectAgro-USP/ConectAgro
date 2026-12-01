import { act, renderHook } from "@testing-library/react";
import type { ProfileRead } from "../api/profiles";
import { changeInAnotherTab } from "../test/cart";
import { anaAsManager, fakeAuth, villageVilaVerde, withAuth } from "../test/helpers";
import { useCart, type CartItem } from "./useCart";

// a chave escrita como fica no navegador, sem a função do módulo
const CART_KEY = `conectagro:carrinho:${villageVilaVerde.public_id}`;
// outro prédio, com uma chave que nenhum outro caso lê antes
const neighbour = { ...anaAsManager, apartment: { ...villageVilaVerde, public_id: "predio-2" } };
const NEIGHBOUR_KEY = "conectagro:carrinho:predio-2";

function item(productPublicId: string, quantity: number): CartItem {
  return { productPublicId, quantity, unitPrice: "20.00", unit: "kg" };
}

const FIRST = item("produto-1", 1);
const SECOND = item("produto-2", 1);
// cada texto tem um defeito só, depois de um item bom
const CORRUPTED = [
  "{carrinho",
  [FIRST, 5],
  [FIRST, FIRST],
  [FIRST, { ...SECOND, productPublicId: 5 }],
  [FIRST, { ...SECOND, productPublicId: "" }],
  [FIRST, { ...SECOND, quantity: 0 }],
  [FIRST, { ...SECOND, unitPrice: 20 }],
  [FIRST, { ...SECOND, unitPrice: "R$ 20.00" }],
  [FIRST, { ...SECOND, unitPrice: "20.001" }],
  [FIRST, { ...SECOND, unit: "caixa" }],
  [FIRST, { ...SECOND, unit: ["kg"] }],
].map((stored) => (typeof stored === "string" ? stored : JSON.stringify(stored)));

function mountCart(user: ProfileRead = anaAsManager) {
  return renderHook(() => useCart(), { wrapper: withAuth(fakeAuth({ user })) });
}

function renderCart(user?: ProfileRead) {
  return mountCart(user).result;
}

type Cart = ReturnType<typeof renderCart>;

function addToCart(cart: Cart, added: CartItem, stock: number) {
  let fits = false;
  act(() => {
    fits = cart.current.add(added, stock);
  });
  return fits;
}

function putInCart(cart: Cart, added: CartItem[]) {
  let left = -1;
  act(() => {
    left = cart.current.put(added);
  });
  return left;
}

// o navegador recusa ler e gravar, como numa aba que bloqueia o armazenamento
function blockStorage() {
  const refuse = () => {
    throw new DOMException("Armazenamento bloqueado", "SecurityError");
  };
  const spies = [
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(refuse),
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(refuse),
  ];
  return () => spies.forEach((spy) => spy.mockRestore());
}

describe("useCart", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("adds up to the stock", () => {
    const cart = renderCart();

    addToCart(cart, item("produto-1", 3), 5);
    addToCart(cart, item("produto-1", 4), 5);
    addToCart(cart, item("produto-2", 1), 5);

    expect(cart.current.quantityOf("produto-1")).toBe(5);
    expect(cart.current.quantityOf("produto-2")).toBe(1);
  });

  it("refuses the 101st product", () => {
    const saved = Array.from({ length: 99 }, (_, n) => item(`produto-${n + 1}`, 1));
    // o carrinho antigo não tem unidade, e o preço pode vir sem centavos
    saved[0] = { productPublicId: "produto-1", quantity: 1, unitPrice: "20.00" };
    saved[1] = { ...saved[1], unitPrice: "20" };
    localStorage.setItem(CART_KEY, JSON.stringify(saved));
    const cart = renderCart();

    expect(addToCart(cart, item("produto-100", 1), 5)).toBe(true);
    expect(addToCart(cart, item("produto-101", 1), 5)).toBe(false);

    expect(cart.current.items).toHaveLength(100);
    expect(putInCart(cart, [item("produto-101", 1)])).toBe(1);
    const longer = Array.from({ length: 101 }, (_, n) => item(`produto-${n + 1}`, 1));
    localStorage.setItem(CART_KEY, JSON.stringify(longer));
    const reopened = renderCart();
    expect(reopened.current.items).toHaveLength(100);
    expect(addToCart(reopened, item("produto-102", 1), 5)).toBe(false);
    expect(JSON.parse(localStorage.getItem(CART_KEY)!)).toHaveLength(101);
  });

  it("empties a corrupted cart", () => {
    for (const stored of CORRUPTED) {
      localStorage.setItem(CART_KEY, stored);
      expect(renderCart().current.items, stored).toEqual([]);
    }
    const cart = renderCart();

    expect(addToCart(cart, item("produto-1", 2), 5)).toBe(true);
    expect(cart.current.items).toEqual([item("produto-1", 2)]);
  });

  it("keeps the cart in memory and follows another tab", () => {
    const unblock = blockStorage();
    const header = renderCart(neighbour);
    expect(header.current.items).toEqual([]);
    addToCart(header, item("produto-1", 2), 5);
    expect(header.current.items).toEqual([item("produto-1", 2)]);
    unblock();
    addToCart(header, item("produto-2", 1), 5);
    const both = [item("produto-1", 2), item("produto-2", 1)];
    expect(header.current.items).toEqual(both);
    expect(JSON.parse(localStorage.getItem(NEIGHBOUR_KEY)!)).toEqual(both);

    changeInAnotherTab([item("produto-3", 1)], NEIGHBOUR_KEY);
    expect(header.current.items).toEqual([item("produto-3", 1)]);
    mountCart(neighbour).unmount();
    changeInAnotherTab(both, NEIGHBOUR_KEY);
    expect(header.current.items).toEqual(both);
    changeInAnotherTab(null);
    expect(header.current.items).toEqual([]);
  });
});
