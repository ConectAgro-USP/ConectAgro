import { screen } from "@testing-library/react";
import type { BuildingNeed } from "../api/interests";
import { address } from "../test/address";
import { item, storedCart } from "../test/cart";
import { fakeApi } from "../test/fakeApi";
import { anaAsManager, pageResponse } from "../test/helpers";
import { alface, mandioca, select, soldOutAlface } from "../test/needs";
import { renderPage } from "../test/render";
import { BuildingNeeds } from "./BuildingNeeds";

const NEEDS = "GET /api/apartments/me/needs";

function renderNeeds(needs: BuildingNeed[]) {
  const api = fakeApi({ [NEEDS]: pageResponse(needs) });
  const options = { profile: anaAsManager, url: "/necessidades", path: "/necessidades" };
  return { api, ...renderPage(<BuildingNeeds />, options) };
}

describe("BuildingNeeds", () => {
  it("takes the needs to the cart", async () => {
    const { api, user } = renderNeeds([mandioca, alface]);
    await select("Mandioca", "Alface");

    await user.click(screen.getByRole("button", { name: "Adicionar ao carrinho" }));

    expect(storedCart()).toEqual([item("produto-1", 12, "20.00"), item("produto-2", 4, "3.50")]);
    expect(address()).toBe("/carrinho");
    expect(api.to(NEEDS)).toHaveLength(1);
  });

  it("leaves a sold out product out", async () => {
    const { user } = renderNeeds([mandioca, soldOutAlface]);
    await select("Mandioca");

    const box = screen.getByRole("checkbox", { name: /^Selecionar Alface de/ });
    await user.click(box);

    expect(box).toBeDisabled();
    expect(box).not.toBeChecked();
    expect(box).toHaveAccessibleDescription("Sem estoque");
    expect(screen.getByText("Sem estoque")).toBeVisible();
    expect(screen.getByRole("region", { name: "Seleção" })).toHaveTextContent(
      "1 produto selecionado, de 1 agricultor",
    );
  });
});
