import { screen, within } from "@testing-library/react";
import { Route, Routes } from "react-router";
import type { ProfileRead } from "../api/profiles";
import type { Reviewable } from "../api/reviews";
import { ProductDetail } from "../pages/ProductDetail";
import { fakeAuth, jsonResponse, pageResponse, renderWithAuth } from "./helpers";
import { interestsResponse } from "./interests";
import { emptyReviews, managerContact, sampleProduct } from "./productDetail";
import { savedReview } from "./reviews";

export const REVIEW_URL = "/api/purchases/compra-7/farmers/farmer-1/reviews";

export const newestFromJoao: Reviewable = {
  purchase_public_id: "compra-7",
  farmer_public_id: "farmer-1",
  farmer_short_name: "João V.",
  farmer_picture_url: "https://example.com/joao.jpg",
  delivered_at: "2026-11-19T15:00:00Z",
  product_names: ["Mandioca", "Alface crespa"],
};
export const olderFromJoao: Reviewable = {
  ...newestFromJoao,
  purchase_public_id: "compra-5",
  delivered_at: "2026-11-05T15:00:00Z",
  product_names: ["Laranja"],
};
export const fromRita: Reviewable = {
  ...newestFromJoao,
  purchase_public_id: "compra-8",
  farmer_public_id: "farmer-2",
  farmer_short_name: "Rita P.",
  delivered_at: "2026-11-25T15:00:00Z",
};

export interface ReviewPageAnswers {
  // cada leitura tira a primeira, e a última se repete
  reviewables?: (Reviewable[] | Response)[];
  farmerReviews?: unknown[];
  sent?: (Response | Promise<Response>)[];
}

function next<Item>(queue: Item[], fallback: Item): Item {
  return (queue.length > 1 ? queue.shift() : queue[0]) ?? fallback;
}

function reviewablesResponse(answer: Reviewable[] | Response): Response {
  return answer instanceof Response ? answer.clone() : pageResponse(answer);
}

function farmerReviewsResponse(answer: unknown): Response {
  return answer instanceof Response ? answer.clone() : jsonResponse(answer);
}

// cada rota responde pela url, e o mock guarda a ordem das chamadas
export function stubProductPage(answers: ReviewPageAnswers = {}) {
  const reviewables = [...(answers.reviewables ?? [[]])];
  const farmerReviews = [...(answers.farmerReviews ?? [emptyReviews])];
  const sent = [...(answers.sent ?? [])];
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input);
    if (url.startsWith("/api/purchases/reviewable")) {
      return reviewablesResponse(next(reviewables, []));
    }
    if (init?.method === "POST") return sent.shift() ?? jsonResponse(savedReview, 201);
    if (url.includes("/reviews")) return farmerReviewsResponse(next(farmerReviews, emptyReviews));
    if (url.endsWith("/contact")) return jsonResponse(managerContact);
    if (url.startsWith("/api/interests/me")) return interestsResponse([]);
    return jsonResponse(sampleProduct);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

export function renderProductAs(user: ProfileRead, answers: ReviewPageAnswers = {}) {
  const fetchMock = stubProductPage(answers);
  renderWithAuth(
    <Routes>
      <Route path="/produtos/:publicId" element={<ProductDetail />} />
    </Routes>,
    fakeAuth({ user }),
    "/produtos/prod-123",
  );
  return fetchMock;
}

export function postsOf(fetchMock: ReturnType<typeof stubProductPage>): string[] {
  return fetchMock.mock.calls
    .filter(([, init]) => init?.method === "POST")
    .map(([url]) => String(url));
}

export async function findReviewSection(): Promise<HTMLElement> {
  return screen.findByRole("region", { name: "Sua avaliação" });
}

export async function findInReviewSection(text: string): Promise<HTMLElement> {
  const section = await findReviewSection();
  return within(section).findByText(text);
}
