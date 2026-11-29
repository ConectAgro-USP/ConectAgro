import { act } from "@testing-library/react";
import { cartKeyOf, type CartItem } from "../hooks/useCart";
import { villageVilaVerde } from "./helpers";

const MANAGER_CART_KEY = cartKeyOf(villageVilaVerde.public_id);

export function storeCart(items: CartItem[], key = MANAGER_CART_KEY) {
  localStorage.setItem(key, JSON.stringify(items));
}

export function storedCart(key = MANAGER_CART_KEY): unknown {
  return JSON.parse(localStorage.getItem(key) ?? "null");
}

export function item(productPublicId: string, quantity = 1, unitPrice = "20.00"): CartItem {
  return { productPublicId, quantity, unitPrice, unit: "kg" };
}

// outra aba grava o carrinho, ou limpa tudo com null, e o navegador avisa esta
export function changeInAnotherTab(items: CartItem[] | null, key = MANAGER_CART_KEY) {
  act(() => {
    if (items === null) localStorage.clear();
    else storeCart(items, key);
    window.dispatchEvent(new StorageEvent("storage", { key: items === null ? null : key }));
  });
}
