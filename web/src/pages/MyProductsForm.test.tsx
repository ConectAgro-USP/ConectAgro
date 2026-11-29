import { screen } from "@testing-library/react";
import { shrinkPicture } from "../components/products/shrinkPicture";
import { fakeApi, type Reply } from "../test/fakeApi";
import { anaAsFarmer, findCard, jsonResponse, press } from "../test/helpers";
import {
  choosePicture,
  fillRequired,
  openNewForm,
  orange,
  productsResponse,
  save,
  SHRUNK,
  stubPreviews,
  UPLOADED_URL,
} from "../test/products";
import { renderPage } from "../test/render";
import { MyProducts } from "./MyProducts";

vi.mock("../components/products/shrinkPicture");

const LIST = "GET /api/products/me";
const CREATE = "POST /api/products";
const CHANGE = "PATCH /api/products/produto-1";
const PICTURE = "POST /api/products/produto-1/picture";
const TOO_BIG = "A foto deve ter no máximo 1 MB";
const LOCKED = "A unidade não muda depois que o produto recebeu interesse ou foi vendido.";
const withoutPicture = { ...orange, picture_url: null };

function renderForm(products: Response, routes: Record<string, Reply | Reply[]> = {}) {
  const api = fakeApi({ [LIST]: products, ...routes });
  const page = renderPage(<MyProducts />, { profile: anaAsFarmer, url: "/meus-produtos" });
  return { api, ...page };
}

describe("MyProducts, form", () => {
  beforeEach(() => {
    stubPreviews();
    vi.mocked(shrinkPicture).mockResolvedValue(SHRUNK);
  });

  it("creates a product", async () => {
    const dozens = { ...orange, unit: "duzia" };
    const { api, user } = renderForm(productsResponse([]), {
      [CREATE]: jsonResponse(dozens, 201),
    });
    await openNewForm();
    await fillRequired("Laranja");
    await user.selectOptions(screen.getByLabelText("Vendido por"), "Dúzia");
    expect(screen.getByLabelText("Preço por dúzia (R$)")).toHaveValue(4.99);
    expect(screen.getByLabelText("Quantidade (dúzias)")).toHaveValue(12);

    await save();

    expect(await findCard("Laranja")).toHaveTextContent("Estoque: 12 dúzias");
    expect(api.to(CREATE).map((sent) => sent.body)).toEqual([
      {
        name: "Laranja",
        description: null,
        picture_url: null,
        quantity: 12,
        price: "4.99",
        unit: "duzia",
        expiration_date: "2030-10-25",
      },
    ]);
  });

  it("sends the picture after the product", async () => {
    const uploaded = { ...orange, picture_url: UPLOADED_URL };
    const { api } = renderForm(productsResponse([]), {
      [CREATE]: jsonResponse(withoutPicture, 201),
      [PICTURE]: jsonResponse(uploaded),
    });
    await openNewForm();
    await choosePicture();
    await fillRequired("Laranja");

    await save();

    const card = await findCard("Laranja");
    expect(card.querySelector("img")).toHaveAttribute("src", UPLOADED_URL);
    expect(api.sent.map((sent) => `${sent.method} ${sent.path}`)).toEqual([LIST, CREATE, PICTURE]);
    expect(api.to(CREATE)[0].body).toMatchObject({ picture_url: null });
    expect(api.to(PICTURE)[0].body).toBe(SHRUNK);
    expect(api.to(LIST)[0].headers.has("Content-Type")).toBe(false);
    expect(api.to(CREATE)[0].headers.get("Content-Type")).toBe("application/json");
    expect(api.to(PICTURE)[0].headers.get("Content-Type")).toBe("image/jpeg");
    expect(api.sent.map((sent) => sent.credentials)).toEqual(["include", "include", "include"]);
  });

  it("does not create the product twice when the picture fails", async () => {
    const { api } = renderForm(productsResponse([]), {
      [CREATE]: jsonResponse(withoutPicture, 201),
      [PICTURE]: [jsonResponse({ detail: TOO_BIG }, 413), jsonResponse(orange)],
      [CHANGE]: jsonResponse(withoutPicture),
    });
    await openNewForm();
    await choosePicture();
    await fillRequired("Laranja");
    await save();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      `O produto foi salvo, mas a foto não foi enviada. ${TOO_BIG}`,
    );

    await save();

    expect(await findCard("Laranja")).toBeVisible();
    expect(api.to(CREATE)).toHaveLength(1);
    expect(api.to(CHANGE)).toHaveLength(1);
    expect(api.to(PICTURE)).toHaveLength(2);
  });

  it("sends only what changed", async () => {
    const changed = { ...orange, price: "5.75" };
    const { api, user } = renderForm(productsResponse([orange]), {
      [CHANGE]: jsonResponse(changed),
    });
    await press(await findCard("Laranja"), "Editar");
    const price = screen.getByLabelText("Preço por quilo (R$)");
    await user.clear(price);
    await user.type(price, "5.75");

    await save();

    expect(await findCard("Laranja")).toHaveTextContent("Valor R$ 5,75");
    expect(api.to(CHANGE).map((sent) => sent.body)).toEqual([{ price: "5.75" }]);
  });

  it("locks the unit of a wanted product", async () => {
    const lemon = { ...orange, public_id: "produto-2", name: "Limão" };
    const { user } = renderForm(productsResponse([{ ...orange, unit_locked: true }, lemon]));
    await press(await findCard("Limão"), "Editar");
    expect(screen.getByLabelText("Vendido por")).toBeEnabled();
    expect(screen.queryByText(LOCKED)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancelar" }));

    await press(await findCard("Laranja"), "Editar");

    const unit = screen.getByLabelText("Vendido por");
    expect(unit).toBeDisabled();
    expect(unit).toHaveAccessibleDescription(LOCKED);
  });
});
