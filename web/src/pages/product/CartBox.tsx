import { useState } from "react";
import { CheckCircleIcon, ShoppingCartIcon } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import type { ProductDetail } from "../../api/products";
import { PrimaryButton } from "../../components/Button";
import { FormError } from "../../components/FormError";
import { TEXT_LINK_CLASSES } from "../../components/linkClasses";
import { formatQuantity } from "../../format";
import { CART_FULL, useCart } from "../../hooks/useCart";
import { ProductContact } from "./ProductContact";
import { QuantityField } from "./QuantityField";
import { upToHint } from "./buyBox";

const ICON_BUTTON_CLASSES = "flex w-full items-center justify-center gap-2";

interface CartBoxProps {
  product: ProductDetail;
  isAvailable: boolean;
  stock: string;
}

// o síndico põe o produto no carrinho, e a compra sai de lá
export function CartBox({ product, isAvailable, stock }: Readonly<CartBoxProps>) {
  const cart = useCart();
  const [params] = useSearchParams();
  const inCart = cart.quantityOf(product.public_id);
  // começa no total das necessidades, ou no que já está no carrinho
  const sent = Number(params.get("quantity"));
  const start = Number.isInteger(sent) && sent > 0 ? sent : Math.max(inCart, 1);
  const first = Math.min(start, product.quantity);
  const [selectedQuantity, setSelectedQuantity] = useState(isAvailable ? String(first) : "");
  const [added, setAdded] = useState(false);
  const [cartError, setCartError] = useState("");
  const requestedQuantity = Number(selectedQuantity);
  const exceeds = requestedQuantity > product.quantity;
  const canAdd = isAvailable && requestedQuantity > 0 && !exceeds && !added;

  // a quantidade escolhida troca a que já estava no carrinho
  function handleAddToCart() {
    const item = {
      productPublicId: product.public_id,
      quantity: requestedQuantity,
      unitPrice: product.price,
      unit: product.unit,
    };
    if (cart.put([item]) === 0) setAdded(true);
    else setCartError(CART_FULL);
  }

  return (
    <>
      <div className="mt-4">
        <QuantityField
          stock={stock}
          value={selectedQuantity}
          disabled={!isAvailable}
          hint={isAvailable ? upToHint(product) : null}
          exceeds={exceeds}
          onChange={(value) => {
            setSelectedQuantity(value);
            setAdded(false);
            setCartError("");
          }}
        />
      </div>

      <div className="mt-6 space-y-3">
        <PrimaryButton
          type="button"
          disabled={!canAdd}
          onClick={handleAddToCart}
          className={ICON_BUTTON_CLASSES}
        >
          {added ? (
            <CheckCircleIcon aria-hidden="true" className="size-5 shrink-0" />
          ) : (
            <ShoppingCartIcon aria-hidden="true" className="size-5 shrink-0" />
          )}
          {added ? "Adicionado ao carrinho" : "Adicionar ao carrinho"}
        </PrimaryButton>
        <ProductContact productPublicId={product.public_id} recipient="agricultor" />
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <output className="block font-bold text-stone-800">
            {inCart > 0 ? `No carrinho: ${formatQuantity(inCart, product.unit)}` : ""}
          </output>
          {inCart > 0 && (
            <Link to="/carrinho" className={TEXT_LINK_CLASSES}>
              Ver o carrinho
            </Link>
          )}
        </div>
        <FormError message={cartError} />
      </div>
    </>
  );
}
