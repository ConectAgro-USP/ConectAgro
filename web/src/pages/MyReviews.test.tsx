import { screen, within } from "@testing-library/react";
import { fakeApi } from "../test/fakeApi";
import { anaAsFarmer, jsonResponse } from "../test/helpers";
import { renderPage } from "../test/render";
import { savedReview } from "../test/reviews";
import { MyReviews } from "./MyReviews";

const praised = {
  ...savedReview,
  public_id: "avaliacao-2",
  rating: 5,
  comment: "Entrega no horário",
  created_at: "2026-11-02T14:00:00Z",
};

describe("MyReviews", () => {
  it("shows the received reviews", async () => {
    const received = { average_rating: 4.5, reviews_count: 2, reviews: [praised, savedReview] };
    const api = fakeApi({ "GET /api/farmers/me/reviews": jsonResponse(received) });
    renderPage(<MyReviews />, { profile: anaAsFarmer, url: "/avaliacoes" });

    const [first, second] = await screen.findAllByRole("listitem");

    expect(screen.getByRole("main")).toHaveTextContent(/Nota média\s*4,5\s*de 5\s*2 avaliações/);
    expect(within(first).getByText("Nota 5 de 5")).toBeInTheDocument();
    expect(within(first).getByText("Entrega no horário")).toBeVisible();
    expect(first).toHaveTextContent(/Feita em\s*02\/11\/2026/);
    expect(within(second).getByText("Nota 4 de 5")).toBeInTheDocument();
    expect(within(second).getByText("Boa mandioca")).toBeVisible();
    expect(second).toHaveTextContent(/Feita em\s*20\/10\/2026/);
    expect(api.sent).toHaveLength(1);
  });
});
