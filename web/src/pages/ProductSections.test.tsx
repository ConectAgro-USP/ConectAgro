import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, Route, Routes } from "react-router";
import {
  anaAsFarmer,
  anaAsManager,
  fakeAuth,
  jsonResponse,
  renderWithAuth,
  stubFetch,
} from "../test/helpers";
import {
  emptyReviews,
  farmerReviews,
  pageLoad,
  renderDetail,
  sampleProduct,
} from "../test/productDetail";
import { ProductDetail } from "./ProductDetail";

const COMMENTS = "Avaliações com comentário";
const written = {
  public_id: "avaliacao-1",
  rating: 5,
  comment: "Entregou no dia combinado",
  created_at: "2026-11-20T15:00:00Z",
  updated_at: null,
};

function reviewCalls(fetchMock: ReturnType<typeof stubFetch>): string[] {
  return fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.includes("/reviews"));
}

describe("ProductDetail, sections", () => {
  it("product page shows three sections in order", async () => {
    stubFetch(...pageLoad());
    renderDetail();

    await screen.findByRole("heading", { name: COMMENTS });
    const sections = screen.getAllByRole("region");

    expect(sections).toHaveLength(3);
    expect(sections[0]).toHaveAccessibleName("Mandioca Natural");
    expect(sections[1]).toHaveAccessibleName("Sua avaliação");
    expect(sections[2]).toHaveAccessibleName(COMMENTS);
    expect(within(sections[0]).getByRole("heading", { level: 1 })).toHaveTextContent(
      "Mandioca Natural",
    );
    expect(within(sections[1]).getByRole("heading", { level: 2 })).toHaveTextContent(
      "Sua avaliação",
    );
  });

  it("shows the review section to the manager", async () => {
    stubFetch(...pageLoad());
    renderDetail(fakeAuth({ user: anaAsManager }));

    expect(await screen.findByRole("region", { name: "Sua avaliação" })).toBeInTheDocument();
  });

  it("comments section shows empty text without comments", async () => {
    stubFetch(...pageLoad(sampleProduct, farmerReviews([], 4, 2)));
    renderDetail();

    const comments = await screen.findByRole("region", { name: COMMENTS });

    expect(comments).toHaveTextContent("Ainda não há comentários sobre este agricultor.");
    expect(within(comments).queryByRole("listitem")).not.toBeInTheDocument();
  });

  it("description sits in the general section", async () => {
    const fetchMock = stubFetch(...pageLoad(sampleProduct, farmerReviews([written], 4.5, 2)));
    renderDetail();

    const general = await screen.findByRole("region", { name: "Mandioca Natural" });
    const comments = await screen.findByRole("region", { name: COMMENTS });

    expect(within(general).getByText(/Mandioca orgânica plantada no sítio/)).toBeVisible();
    expect(general).toHaveTextContent("Vendido por");
    expect(general).toHaveTextContent("4,5 de 5 (2 avaliações)");
    expect(general).not.toHaveTextContent("Entregou no dia combinado");
    expect(comments).toHaveTextContent("Entregou no dia combinado");
    expect(reviewCalls(fetchMock)).toHaveLength(1);
  });

  it("farmer does not see the review section", async () => {
    stubFetch(jsonResponse(sampleProduct), jsonResponse(emptyReviews));
    renderDetail(fakeAuth({ user: anaAsFarmer }));

    expect(await screen.findByRole("region", { name: COMMENTS })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Sua avaliação" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("region")).toHaveLength(2);
  });

  it("reads the reviews of the other farmer after moving to his product", async () => {
    const other = {
      ...sampleProduct,
      public_id: "prod-456",
      name: "Alface Crespa",
      farmer: { ...sampleProduct.farmer, public_id: "farmer-2", short_name: "Rita P." },
    };
    const fetchMock = stubFetch(
      jsonResponse(sampleProduct),
      jsonResponse(emptyReviews),
      jsonResponse(other),
      jsonResponse(farmerReviews([written], 5, 1)),
    );
    renderWithAuth(
      <>
        <Link to="/produtos/prod-456">Outro produto</Link>
        <Routes>
          <Route path="/produtos/:publicId" element={<ProductDetail />} />
        </Routes>
      </>,
      fakeAuth(),
      "/produtos/prod-123",
    );
    await screen.findByText("Ainda não há comentários sobre este agricultor.");

    await userEvent.click(screen.getByRole("link", { name: "Outro produto" }));

    expect(await screen.findByText("Entregou no dia combinado")).toBeVisible();
    expect(reviewCalls(fetchMock)).toEqual([
      "/api/farmers/farmer-1/reviews?page=1&with_comment=true",
      "/api/farmers/farmer-2/reviews?page=1&with_comment=true",
    ]);
  });
});
