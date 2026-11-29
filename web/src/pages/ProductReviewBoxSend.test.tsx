import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { anaAsManager, jsonResponse } from "../test/helpers";
import { emptyReviews, farmerReviews } from "../test/productDetail";
import {
  findInReviewSection,
  findReviewSection,
  newestFromJoao,
  olderFromJoao,
  postsOf,
  renderProductAs,
  REVIEW_URL,
  urlsOf,
} from "../test/productReview";

const NEWEST = "Entrega de 19/11/2026: Mandioca e Alface crespa";
const OLDER = "Entrega de 05/11/2026: Laranja";
const written = {
  public_id: "avaliacao-1",
  rating: 5,
  comment: "Entregou no dia combinado",
  created_at: "2026-11-29T15:00:00Z",
  updated_at: null,
};

async function rateFive(section: HTMLElement) {
  await userEvent.click(within(section).getByRole("radio", { name: /^5 estrelas,/ }));
}

function countOf(urls: string[], start: string): number {
  return urls.filter((url) => url.startsWith(start)).length;
}

describe("ProductReviewBox, sending", () => {
  it("after sending, comments reload and the next delivery shows", async () => {
    const fetchMock = renderProductAs(anaAsManager, {
      reviewables: [[newestFromJoao, olderFromJoao]],
      farmerReviews: [emptyReviews, farmerReviews([written], 5, 1)],
    });
    await findInReviewSection(NEWEST);
    const section = await findReviewSection();

    await rateFive(section);
    await userEvent.type(within(section).getByLabelText("Comentário (opcional)"), " Ótimo ");
    await userEvent.click(within(section).getByRole("button", { name: "Enviar" }));

    expect(await within(section).findByRole("status")).toHaveTextContent(
      "Avaliação enviada. Obrigado!",
    );
    expect(await within(section).findByText(OLDER)).toBeVisible();
    expect(within(section).queryByText(NEWEST)).not.toBeInTheDocument();
    expect(await screen.findByText("Entregou no dia combinado")).toBeVisible();
    expect(postsOf(fetchMock)).toEqual([REVIEW_URL]);
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === "POST");
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({ rating: 5, comment: "Ótimo" });
    expect(countOf(urlsOf(fetchMock), "/api/farmers/farmer-1/reviews")).toBe(2);
  });

  it("double click on Enviar sends one review", async () => {
    const fetchMock = renderProductAs(anaAsManager, {
      reviewables: [[newestFromJoao]],
      sent: [new Promise<Response>(() => {})],
    });
    await findInReviewSection(NEWEST);
    const section = await findReviewSection();
    await rateFive(section);

    await userEvent.dblClick(within(section).getByRole("button", { name: "Enviar" }));

    expect(within(section).getByRole("button", { name: "Enviando..." })).toBeDisabled();
    expect(postsOf(fetchMock)).toEqual([REVIEW_URL]);
  });

  it.each([409, 404])("%i reloads the deliveries", async (status) => {
    const refusal = jsonResponse({ detail: "Esta entrega já foi avaliada" }, status);
    const fetchMock = renderProductAs(anaAsManager, {
      reviewables: [[newestFromJoao, olderFromJoao], [olderFromJoao]],
      sent: [refusal],
    });
    await findInReviewSection(NEWEST);
    const section = await findReviewSection();
    await rateFive(section);

    await userEvent.click(within(section).getByRole("button", { name: "Enviar" }));

    expect(await within(section).findByText(OLDER)).toBeVisible();
    expect(within(section).getByRole("status")).toHaveTextContent("");
    const urls = urlsOf(fetchMock);
    expect(countOf(urls, "/api/purchases/reviewable")).toBe(2);
    expect(countOf(urls, "/api/farmers/farmer-1/reviews")).toBe(1);
  });

  it("other refusal keeps the delivery and shows the error", async () => {
    const failure = jsonResponse({ detail: "Erro no servidor" }, 500);
    const fetchMock = renderProductAs(anaAsManager, {
      reviewables: [[newestFromJoao]],
      sent: [failure],
    });
    await findInReviewSection(NEWEST);
    const section = await findReviewSection();
    await rateFive(section);

    await userEvent.click(within(section).getByRole("button", { name: "Enviar" }));

    expect(await within(section).findByText("Erro no servidor")).toBeVisible();
    expect(within(section).getByText(NEWEST)).toBeVisible();
    expect(countOf(urlsOf(fetchMock), "/api/purchases/reviewable")).toBe(1);
  });
});
