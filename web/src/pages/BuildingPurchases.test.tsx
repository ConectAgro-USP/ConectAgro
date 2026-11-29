import { within } from "@testing-library/react";
import type { BuildingPurchase } from "../api/purchases";
import { fakeApi } from "../test/fakeApi";
import { anaAsManager, findCard, jsonResponse, pageResponse, press } from "../test/helpers";
import { openPurchase, osvaldoPart, pageOf, purchase } from "../test/purchases";
import { renderPage } from "../test/render";
import { BuildingPurchases } from "./BuildingPurchases";

const PURCHASES = "GET /api/apartments/me/purchases";
const REVIEWABLE = "GET /api/purchases/reviewable";
const CANCEL = "POST /api/purchases/compra-2/cancel";
const CANCEL_BUTTON = { name: "Cancelar compra" };

function cancelled(): BuildingPurchase {
  const closed = { status: "CANCELADA" as const, closed_at: "2026-11-12T15:00:00Z" };
  return { ...openPurchase, ...closed, purchase_parts: [{ ...osvaldoPart, ...closed }] };
}

describe("BuildingPurchases", () => {
  it("cancels a purchase", async () => {
    const api = fakeApi({
      [PURCHASES]: [pageOf(purchase, openPurchase), pageOf(purchase, cancelled())],
      [REVIEWABLE]: pageResponse([]),
      [CANCEL]: jsonResponse({}),
    });
    renderPage(<BuildingPurchases />, { profile: anaAsManager, url: "/compras" });
    const card = await findCard("Osvaldo S.");
    expect(within(card).getAllByText("A caminho")).toHaveLength(2);
    const partlyDelivered = await findCard("Osvaldo S. e Maria F.");
    expect(within(partlyDelivered).queryByRole("button", CANCEL_BUTTON)).not.toBeInTheDocument();

    await press(card, "Cancelar compra");
    expect(within(card).getByText("Cancelar esta compra?")).toBeVisible();
    expect(api.to(CANCEL)).toHaveLength(0);
    await press(card, "Cancelar compra");

    expect(await within(card).findByText("Cancelada")).toBeVisible();
    expect(within(card).queryByRole("button", CANCEL_BUTTON)).not.toBeInTheDocument();
    expect(api.to(CANCEL)).toHaveLength(1);
    expect(api.to(PURCHASES)).toHaveLength(2);
    expect(api.to(REVIEWABLE).map((sent) => sent.query.get("page_size"))).toEqual(["100"]);
  });
});
