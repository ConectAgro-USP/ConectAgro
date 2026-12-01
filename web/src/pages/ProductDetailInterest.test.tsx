import { screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { fakeApi, noContent, type Reply } from "../test/fakeApi";
import { anaAsBuyer, jsonResponse, pageBody } from "../test/helpers";
import { interestsResponse } from "../test/interests";
import { emptyReviews, managerContact, sampleProduct } from "../test/productDetail";
import { delivered, inPurchase, openInterest } from "../test/productInterest";
import { renderPage } from "../test/render";
import { ProductDetail } from "./ProductDetail";

const PRODUCT = "GET /api/products/prod-123";
const INTERESTS = "GET /api/interests/me";
const CREATE = "POST /api/interests";
const CHANGE = "PATCH /api/interests/interesse-9";
const REMOVE = "DELETE /api/interests/interesse-9";
const CONFLICT = "Este interesse já está numa compra do prédio";

// a carga da página, e o que mais o teste declarar
function renderProduct(interests: Reply | Reply[], more: Record<string, Reply | Reply[]> = {}) {
  const api = fakeApi({
    [PRODUCT]: jsonResponse(sampleProduct),
    [INTERESTS]: interests,
    "GET /api/products/prod-123/contact": jsonResponse(managerContact),
    "GET /api/farmers/farmer-1/reviews": jsonResponse(emptyReviews),
    "GET /api/purchases/reviewable": jsonResponse(pageBody([])),
    ...more,
  });
  const page = renderPage(<ProductDetail />, {
    profile: anaAsBuyer("APROVADO"),
    url: "/produtos/prod-123",
    path: "/produtos/:publicId",
  });
  return { api, ...page };
}

async function typeQuantity(user: UserEvent, value: string) {
  const field = await screen.findByLabelText("Quantidade");
  await user.clear(field);
  await user.type(field, value);
}

describe("ProductDetail, interest", () => {
  it("registers the interest", async () => {
    const created = jsonResponse({ ...openInterest, quantity: 3 }, 201);
    const { api, user } = renderProduct(interestsResponse([]), { [CREATE]: created });
    await typeQuantity(user, "3");

    await user.click(screen.getByRole("button", { name: "Registrar interesse" }));

    expect(await screen.findByText("Interesse registrado")).toBeVisible();
    const body = { product_public_id: "prod-123", quantity: 3, unit: "kg" };
    expect(api.to(CREATE).map((sent) => sent.body)).toEqual([body]);
  });

  it("refuses a quantity above the stock", async () => {
    const { user } = renderProduct(interestsResponse([]));
    await typeQuantity(user, "25");
    expect(screen.getByRole("button", { name: "Registrar interesse" })).toBeEnabled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    await typeQuantity(user, "26");

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("A quantidade informada excede o estoque disponível.");
    expect(screen.getByRole("button", { name: "Registrar interesse" })).toBeDisabled();
  });

  it("updates the interest", async () => {
    const saved = jsonResponse({ ...openInterest, quantity: 8 });
    const { api, user } = renderProduct(interestsResponse([openInterest]), { [CHANGE]: saved });
    await typeQuantity(user, "8");

    await user.click(screen.getByRole("button", { name: "Atualizar interesse" }));

    expect(await screen.findByText("Interesse atualizado")).toBeVisible();
    expect(screen.getByText("No seu interesse: 8 kg")).toBeVisible();
    expect(api.to(CHANGE).map((sent) => sent.body)).toEqual([{ quantity: 8, unit: "kg" }]);
  });

  it("removes the interest", async () => {
    const { api, user } = renderProduct(interestsResponse([openInterest]), {
      [REMOVE]: noContent(),
    });
    await user.click(await screen.findByRole("button", { name: "Remover" }));

    await user.click(screen.getByRole("button", { name: "Remover" }));

    expect(await screen.findByText("Interesse removido")).toBeVisible();
    expect(api.to(REMOVE)).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Registrar interesse" })).toBeEnabled();
    expect(screen.getByLabelText("Quantidade")).toHaveValue("1");
  });

  it("reads the product again after a conflict", async () => {
    const reread = jsonResponse({ ...sampleProduct, quantity: 4 });
    const { api, user } = renderProduct(
      [interestsResponse([openInterest]), interestsResponse([inPurchase])],
      {
        [PRODUCT]: [jsonResponse(sampleProduct), reread],
        [CHANGE]: jsonResponse({ detail: CONFLICT }, 409),
      },
    );
    await typeQuantity(user, "8");

    await user.click(screen.getByRole("button", { name: "Atualizar interesse" }));

    const note = await screen.findByText("Incluído na compra de 20/11, entrega prevista 27/11");
    expect(note).toBeVisible();
    expect(await screen.findByText("4 kg disponíveis")).toBeVisible();
    expect(screen.getByText(CONFLICT)).toBeVisible();
    expect(api.to(PRODUCT)).toHaveLength(2);
    expect(api.to(INTERESTS)).toHaveLength(2);
  });

  it("asks again after the delivery", async () => {
    const { api, user } = renderProduct(interestsResponse([delivered]), {
      [CHANGE]: jsonResponse(openInterest),
    });
    await screen.findByText("Entregue em 25/11");

    await user.click(screen.getByRole("button", { name: "Pedir de novo" }));

    expect(await screen.findByText("Interesse registrado de novo")).toBeVisible();
    expect(api.to(CHANGE).map((sent) => sent.body)).toEqual([{ quantity: 5, unit: "kg" }]);
  });
});
