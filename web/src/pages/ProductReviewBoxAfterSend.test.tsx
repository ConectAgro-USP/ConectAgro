import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { anaAsManager, jsonResponse } from "../test/helpers";
import { farmerReviews } from "../test/productDetail";
import {
  findInReviewSection,
  findReviewSection,
  newestFromJoao,
  renderProductAs,
  type ReviewPageAnswers,
} from "../test/productReview";

const NEWEST = "Entrega de 19/11/2026: Mandioca e Alface crespa";
const COMMENTS = "Avaliações com comentário";

function review(day: number, comment: string) {
  return {
    public_id: `avaliacao-${day}`,
    rating: 5,
    comment,
    created_at: `2026-11-${String(day).padStart(2, "0")}T15:00:00Z`,
    updated_at: null,
  };
}

async function sendFiveStars(answers: ReviewPageAnswers) {
  renderProductAs(anaAsManager, { reviewables: [[newestFromJoao]], ...answers });
  await findInReviewSection(NEWEST);
  const section = await findReviewSection();
  await userEvent.click(within(section).getByRole("radio", { name: /^5 estrelas,/ }));
  await userEvent.click(within(section).getByRole("button", { name: "Enviar" }));
  return section;
}

describe("ProductReviewBox, after a send", () => {
  it("moves the focus to the sent message", async () => {
    const section = await sendFiveStars({});

    const status = await within(section).findByText("Avaliação enviada. Obrigado!");

    expect(status).toHaveFocus();
  });

  it("shows a failed reload of the comments while folded", async () => {
    const written = [review(20, "Muito bom"), review(18, "Chegou cedo")];
    const failure = jsonResponse({ detail: "Algo deu errado no servidor" }, 500);
    await sendFiveStars({ farmerReviews: [farmerReviews(written, 5, 2), failure] });

    const comments = await screen.findByRole("region", { name: COMMENTS });

    expect(await within(comments).findByText("Algo deu errado no servidor")).toBeVisible();
    expect(within(comments).getByRole("button", { name: "Tentar de novo" })).toBeVisible();
  });

  it("shows a failed reload of the comments when none was written", async () => {
    const failure = jsonResponse({ detail: "Algo deu errado no servidor" }, 500);
    await sendFiveStars({ farmerReviews: [farmerReviews([], 4, 1), failure] });

    const comments = await screen.findByRole("region", { name: COMMENTS });

    expect(await within(comments).findByText("Algo deu errado no servidor")).toBeVisible();
    expect(comments).toHaveTextContent("Ainda não há comentários sobre este agricultor.");
  });
});
