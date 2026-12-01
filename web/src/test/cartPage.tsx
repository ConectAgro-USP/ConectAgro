import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import type { ProductDetail } from "../api/products";
import type { CartItem } from "../hooks/useCart";
import { alface, laranja, mandioca } from "./needs";

export const JOAO = "João Vikator, Sítio LabXP";
export const MANDIOCA = mandioca.product;
export const ALFACE = alface.product;
export const LARANJA = laranja.product;

export function inCart(product: ProductDetail, quantity: number): CartItem {
  return {
    productPublicId: product.public_id,
    quantity,
    unitPrice: product.price,
    unit: product.unit,
  };
}

export function quantityOf(name: string, group: HTMLElement = document.body): HTMLElement {
  return within(group).getByRole("spinbutton", { name: `Quantidade de ${name} em kg` });
}

export async function findQuantity(name: string): Promise<HTMLElement> {
  return screen.findByRole("spinbutton", { name: `Quantidade de ${name} em kg` });
}

export function groupOf(farmer: string): HTMLElement {
  return screen.getByRole("heading", { name: farmer }).closest("section")!;
}

export function lineOf(name: string): HTMLElement {
  return screen.getByRole("link", { name }).closest("li")!;
}

async function fillDeliveryDate(user: UserEvent, date: string) {
  await user.type(screen.getByLabelText("Entrega prevista"), date);
}

export async function confirm(user: UserEvent, date = "2099-12-01") {
  await fillDeliveryDate(user, date);
  await user.click(screen.getByRole("button", { name: "Confirmar compra" }));
}
