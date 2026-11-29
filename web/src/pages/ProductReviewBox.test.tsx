import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  anaAsBuyer,
  anaAsFarmer,
  anaAsManager,
  fakeAuth,
  jsonResponse,
  urlsOf,
} from "../test/helpers";
import { emptyReviews } from "../test/productDetail";
import {
  findInReviewSection,
  findReviewSection,
  fromRita,
  newestFromJoao,
  olderFromJoao,
  renderProductAs,
} from "../test/productReview";
import { closedCalls, renderVisitorApp } from "../test/visitor";

const NOTHING =
  "Nada para avaliar agora. Quando uma compra deste agricultor for entregue, " +
  "você poderá avaliá-la aqui.";
const WAIT = "Você poderá avaliar depois que o síndico aprovar seu vínculo.";
const NEWEST = "Entrega de 19/11/2026: Mandioca e Alface crespa";
const REVIEWABLE = "/api/purchases/reviewable";

describe("ProductReviewBox", () => {
  it("visitor sees the login invite", async () => {
    renderVisitorApp("/produtos/prod-123");

    const section = await findReviewSection();

    expect(section).toHaveTextContent("Entre para avaliar este agricultor.");
    expect(within(section).getByRole("link", { name: "Entrar" })).toHaveAttribute(
      "href",
      "/login?proximo=%2Fprodutos%2Fprod-123",
    );
    expect(within(section).queryByRole("radio")).not.toBeInTheDocument();
  });

  it("visitor makes no closed request", async () => {
    const { fetchMock } = renderVisitorApp("/produtos/prod-123");

    await findInReviewSection("Entre para avaliar este agricultor.");
    await screen.findByText("Ainda não há comentários sobre este agricultor.");

    expect(closedCalls(fetchMock)).toEqual([]);
  });

  it.each(["PENDENTE", "RECUSADO"] as const)(
    "pending resident sees the approval text (%s)",
    async (status) => {
      const { fetchMock } = renderVisitorApp(
        "/produtos/prod-123",
        { reviews: emptyReviews },
        fakeAuth({ user: anaAsBuyer(status) }),
      );

      expect(await findInReviewSection(WAIT)).toBeVisible();
      await screen.findByText("Ainda não há comentários sobre este agricultor.");
      expect(screen.queryByRole("radio")).not.toBeInTheDocument();
      expect(closedCalls(fetchMock)).toEqual([]);
    },
  );

  it("manager with nothing to rate sees the nothing-to-rate text", async () => {
    renderProductAs(anaAsManager, { reviewables: [[fromRita]] });

    expect(await findInReviewSection(NOTHING)).toBeVisible();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  });

  it("manager rates the newest delivery of this farmer", async () => {
    renderProductAs(anaAsManager, { reviewables: [[olderFromJoao, fromRita, newestFromJoao]] });

    const context = await findInReviewSection(NEWEST);
    const section = await findReviewSection();

    expect(context).toBeVisible();
    expect(section).not.toHaveTextContent("Laranja");
    const farmer = within(section).getByRole("heading", { level: 3, name: "João V." });
    expect(farmer).not.toHaveFocus();
    expect(section.querySelector("img")).toHaveAttribute("src", newestFromJoao.farmer_picture_url);
    expect(within(section).getByRole("group", { name: "Sua nota" })).toBeInTheDocument();
    expect(within(section).getByLabelText("Comentário (opcional)")).toBeVisible();
    expect(within(section).getByRole("button", { name: "Enviar" })).toBeEnabled();
    expect(within(section).queryByRole("button", { name: "Cancelar" })).not.toBeInTheDocument();
  });

  it("manager retries when the deliveries do not load", async () => {
    const failure = jsonResponse({ detail: "Erro no servidor" }, 500);
    renderProductAs(anaAsManager, { reviewables: [failure, [newestFromJoao]] });

    expect(await findInReviewSection("Erro no servidor")).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));

    expect(await findInReviewSection(NEWEST)).toBeVisible();
  });

  it("approved resident rates too", async () => {
    renderProductAs(anaAsBuyer("APROVADO"), { reviewables: [[newestFromJoao]] });

    expect(await findInReviewSection(NEWEST)).toBeVisible();
  });

  it("farmer makes no request for deliveries to rate", async () => {
    const fetchMock = renderProductAs(anaAsFarmer);

    await screen.findByRole("region", { name: "Avaliações com comentário" });

    expect(urlsOf(fetchMock).some((url) => url.startsWith(REVIEWABLE))).toBe(false);
  });

  it("asks for the deliveries after the product, the contact and the reviews", async () => {
    const fetchMock = renderProductAs(anaAsManager, { reviewables: [[newestFromJoao]] });

    await findInReviewSection(NEWEST);

    expect(urlsOf(fetchMock)).toEqual([
      "/api/products/prod-123",
      "/api/products/prod-123/contact",
      "/api/farmers/farmer-1/reviews?page=1&with_comment=true",
      "/api/purchases/reviewable?page=1&page_size=100",
    ]);
  });
});
