import { ShoppingCartIcon } from "lucide-react";
import { NavLink } from "react-router";
import { formatCount } from "../format";
import { useCart } from "../hooks/useCart";
import { headerItemClasses, type HeaderSize } from "./headerClasses";

const COUNT_CLASSES =
  "absolute -top-2 left-4 flex h-5 min-w-5 items-center justify-center rounded-full px-1 " +
  "text-xs tabular-nums";

// só o síndico tem carrinho, e o número diz quantos produtos estão nele
export function CartLink({ size }: Readonly<{ size: HeaderSize }>) {
  const cart = useCart();
  if (!cart.enabled) return null;
  const count = cart.items.length;

  return (
    <NavLink
      to="/carrinho"
      aria-label={`Carrinho, ${formatCount(count, "item", "itens")}`}
      className={({ isActive }) => headerItemClasses(size, isActive)}
    >
      <span className="relative">
        <ShoppingCartIcon aria-hidden="true" className="size-6" />
        <span
          className={`${COUNT_CLASSES} ${count > 0 ? "bg-lime-800 text-white" : "bg-stone-200"}`}
        >
          {count}
        </span>
      </span>
      Carrinho
    </NavLink>
  );
}
