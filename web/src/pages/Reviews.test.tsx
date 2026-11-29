import { screen, within } from "@testing-library/react";
import { fakeApi, type Reply } from "../test/fakeApi";
import { anaAsManager, jsonResponse, pageResponse } from "../test/helpers";
import { renderPage } from "../test/render";
import {
  comment,
  fromMaria,
  lastDelivery,
  mine,
  OSVALDO_URL,
  savedReview,
  send,
  star,
  title,
} from "../test/reviews";
import { Reviews } from "./Reviews";

const PENDING = "GET /api/purchases/reviewable";
const AUTHORED = "GET /api/reviews/me";
const CREATE = "POST /api/purchases/compra-2/farmers/agricultor-1/reviews";
const CHANGE = "PATCH /api/reviews/avaliacao-1";

function renderReviews(
  url: string,
  pending: Reply | Reply[],
  authored: Reply | Reply[],
  more: Record<string, Reply> = {},
) {
  const api = fakeApi({ [PENDING]: pending, [AUTHORED]: authored, ...more });
  const page = renderPage(<Reviews />, { profile: anaAsManager, url });
  return { api, ...page };
}

function queriesOf(requests: { query: URLSearchParams }[]) {
  return requests.map((sent) => Object.fromEntries(sent.query));
}

describe("Reviews", () => {
  it("asks for a rating", async () => {
    const created = jsonResponse(savedReview, 201);
    const { api } = renderReviews(OSVALDO_URL, pageResponse([lastDelivery]), pageResponse([]), {
      [CREATE]: created,
    });
    await screen.findByRole("button", { name: "Enviar" });

    await send();

    expect(screen.getByRole("alert")).toHaveTextContent("Escolha uma nota de 1 a 5 estrelas");
    expect(api.to(CREATE)).toHaveLength(0);
    expect(api.to(PENDING)).toHaveLength(1);
  });

  it("sends the review", async () => {
    const created = { ...savedReview, public_id: "nova", rating: 5, comment: "Chegou fresquinho" };
    const { api, user } = renderReviews(
      OSVALDO_URL,
      pageResponse([lastDelivery, fromMaria]),
      pageResponse([]),
      { [CREATE]: jsonResponse(created, 201) },
    );
    await screen.findByRole("button", { name: "Enviar" });
    await user.click(star(5));
    await user.type(comment(), "  Chegou fresquinho  ");

    await send();

    expect(await screen.findByText(/^Avaliação enviada/)).toBeVisible();
    expect(title()).toHaveTextContent("Avaliações");
    expect(api.to(CREATE).map((sent) => sent.body)).toEqual([
      { rating: 5, comment: "Chegou fresquinho" },
    ]);
    const waiting = within(screen.getByRole("list", { name: "Avaliações pendentes" }));
    expect(waiting.getAllByRole("listitem")).toHaveLength(1);
    expect(waiting.getByRole("heading", { name: "Maria F." })).toBeVisible();
    const authored = within(screen.getByRole("list", { name: "Suas avaliações" }));
    expect(authored.getByText("Chegou fresquinho")).toBeVisible();
  });

  it("edits a review", async () => {
    const edited = { ...savedReview, rating: 2, comment: "Veio murcha" };
    const saved = jsonResponse({ ...edited, updated_at: "2026-11-16T14:00:00Z" });
    const { api, user } = renderReviews("/avaliar", pageResponse([]), pageResponse([mine]), {
      [CHANGE]: saved,
    });
    await user.click(await screen.findByRole("link", { name: "Editar" }));
    expect(title()).toHaveTextContent("Editar avaliação");
    await user.click(star(2));
    await user.clear(comment());
    await user.type(comment(), "Veio murcha");

    await user.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("Avaliação atualizada.")).toBeVisible();
    expect(api.to(CHANGE).map((sent) => sent.body)).toEqual([
      { rating: 2, comment: "Veio murcha" },
    ]);
    const review = within(screen.getByRole("list", { name: "Suas avaliações" }));
    expect(review.getByText("Nota 2 de 5")).toBeVisible();
    expect(review.getByText("Veio murcha")).toBeVisible();
  });

  it("reloads the lists after a conflict", async () => {
    const already = jsonResponse({ detail: "Você já avaliou este agricultor nesta compra" }, 409);
    const { api } = renderReviews(
      `${OSVALDO_URL}&nota=2`,
      [pageResponse([lastDelivery]), pageResponse([])],
      [pageResponse([]), pageResponse([mine])],
      { [CREATE]: already },
    );
    await screen.findByRole("button", { name: "Enviar" });

    await send();

    expect(await screen.findByText(/Ela pode já ter sido avaliada/)).toBeVisible();
    expect(api.to(CREATE)).toHaveLength(1);
    expect(queriesOf(api.to(PENDING))).toEqual([{ page: "1" }, { page: "1" }]);
    expect(queriesOf(api.to(AUTHORED))).toEqual([{ page: "1" }, { page: "1" }]);
  });
});
