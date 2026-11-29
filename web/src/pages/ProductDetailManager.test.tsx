import { screen } from "@testing-library/react";
import { item, storeCart, storedCart } from "../test/cart";
import { fakeApi } from "../test/fakeApi";
import { anaAsManager, jsonResponse } from "../test/helpers";
import { emptyReviews, sampleProduct } from "../test/productDetail";
import { renderPage } from "../test/render";
import { ProductDetail } from "./ProductDetail";

const farmerContact = {
  recipient_name: "João V.",
  cellphone: "11912345678",
  message: "Olá, João V.! Tenho interesse no seu produto Mandioca Natural.",
};

function renderAsManager() {
  fakeApi({
    "GET /api/products/prod-123": jsonResponse(sampleProduct),
    "GET /api/products/prod-123/contact": jsonResponse(farmerContact),
    "GET /api/farmers/farmer-1/reviews": jsonResponse(emptyReviews),
  });
  return renderPage(<ProductDetail />, {
    profile: anaAsManager,
    url: "/produtos/prod-123",
    path: "/produtos/:publicId",
  });
}

describe("ProductDetail, manager", () => {
  it("adds the typed quantity to the cart", async () => {
    storeCart([item("prod-123", 20)]);
    const { user } = renderAsManager();
    const quantity = await screen.findByLabelText("Quantidade");
    await user.clear(quantity);

    await user.type(quantity, "6");

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("A quantidade informada excede o estoque disponível.");
    expect(screen.getByRole("button", { name: "Adicionar ao carrinho" })).toBeDisabled();
    await user.clear(quantity);
    await user.type(quantity, "5");
    await user.click(screen.getByRole("button", { name: "Adicionar ao carrinho" }));

    expect(screen.getByText("No carrinho: 25 kg")).toBeVisible();
    expect(screen.getByText("Todo o estoque já está no carrinho.")).toBeVisible();
    expect(screen.getByRole("link", { name: "Ver o carrinho" })).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(quantity).toBeDisabled();
    expect(storedCart()).toEqual([item("prod-123", 25)]);
  });

  it("opens the farmer's WhatsApp", async () => {
    renderAsManager();

    const link = await screen.findByRole("link", { name: "Falar com o agricultor" });

    const text = encodeURIComponent(farmerContact.message);
    expect(link).toHaveAttribute("href", `https://wa.me/5511912345678?text=${text}`);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });
});
