import { screen, within } from "@testing-library/react";
import type { OwnReceivedReview, ReceivedReviews } from "../api/reviews";
import { anaAsFarmer, fakeAuth, jsonResponse, renderWithAuth, stubFetch } from "../test/helpers";
import { MyReviews } from "./MyReviews";

const delivered: OwnReceivedReview = {
  public_id: "avaliacao-1",
  rating: 5,
  comment: "Tudo fresco.",
  product_names: ["Mandioca", "Alface crespa"],
  delivered_at: "2026-10-19T14:00:00Z",
  created_at: "2026-10-20T14:00:00Z",
  updated_at: null,
};

const undelivered: OwnReceivedReview = {
  ...delivered,
  public_id: "avaliacao-2",
  product_names: ["Alface"],
  delivered_at: null,
};

async function renderCards(...reviews: OwnReceivedReview[]): Promise<HTMLElement[]> {
  const body: ReceivedReviews = {
    average_rating: 5,
    reviews_count: reviews.length,
    reviews,
  };
  stubFetch(jsonResponse(body));
  renderWithAuth(<MyReviews />, fakeAuth({ user: anaAsFarmer }));
  return screen.findAllByRole("listitem");
}

describe("MyReviews products and delivery", () => {
  it("review card names the delivered products", async () => {
    const [card] = await renderCards(delivered);

    expect(
      within(card).getByRole("heading", { level: 2, name: "Mandioca e Alface crespa" }),
    ).toBeVisible();
  });

  it("review card shows the delivery date", async () => {
    const [card] = await renderCards(delivered);

    expect(within(card).getByText(/Entregue em/)).toHaveTextContent("Entregue em 19/10/2026");
  });

  it("starts the card with the products, then the delivery, the stars and the date", async () => {
    const [card] = await renderCards(delivered);

    expect(card).toHaveTextContent(
      /^Mandioca e Alface crespa\s*Entregue em 19\/10\/2026\s*Nota 5 de 5\s*Tudo fresco\.\s*Feita em\s*20\/10\/2026$/,
    );
  });

  it("leaves out the delivery line when the purchase has no delivery date", async () => {
    const [card] = await renderCards(undelivered);

    expect(within(card).getByRole("heading", { level: 2, name: "Alface" })).toBeVisible();
    expect(within(card).queryByText(/Entregue em/)).not.toBeInTheDocument();
  });

  it("keeps the product names as text, one card per review", async () => {
    const cards = await renderCards(delivered, undelivered);

    expect(cards).toHaveLength(2);
    expect(within(cards[0]).queryByRole("list")).not.toBeInTheDocument();
  });
});
