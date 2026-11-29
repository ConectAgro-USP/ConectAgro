import { screen, within } from "@testing-library/react";
import { address } from "../test/address";
import { fakeApi, type Reply, type SentRequest } from "../test/fakeApi";
import { FIRST_SEARCH, joao, laranja, mandioca, maria } from "../test/farmers";
import { anaAsManager, findCard, jsonResponse, pageOf } from "../test/helpers";
import { renderPage } from "../test/render";
import { NearbyFarmers } from "./NearbyFarmers";

const FARMERS = "GET /api/farmers";
const PRODUCTS = "GET /api/products";
const FARMER_FIELD = { name: "Nome do agricultor ou do sítio" };
const WITHOUT_DISTANCE = { name: "Ver agricultores sem a distância" };
const NO_POINT =
  "Não foi possível localizar o CEP do prédio para calcular as distâncias. " +
  "O síndico deve revisar o CEP em Meu perfil";

function renderFarmers(farmers: Reply, more: Record<string, Reply> = {}, url = "/agricultores") {
  const api = fakeApi({ [FARMERS]: farmers, ...more });
  return { api, ...renderPage(<NearbyFarmers />, { profile: anaAsManager, url }) };
}

function searchOf(sent: SentRequest): string {
  return `${sent.path}?${sent.query}`;
}

describe("NearbyFarmers", () => {
  it("searches by name, product and distance", async () => {
    const { api, user } = renderFarmers((sent) =>
      pageOf(sent.query.has("name") ? [maria] : [maria, joao]),
    );
    await findCard("João V.");
    expect(searchOf(api.to(FARMERS)[0])).toBe(FIRST_SEARCH);
    const card = await findCard("Maria S.");
    expect(card).toHaveTextContent("Distância: 3,1 km");
    expect(card).toHaveTextContent(/Entregas no prazo:\s*95,5%/);
    const lastQuery = () => Object.fromEntries(api.to(FARMERS).at(-1)!.query);

    await user.click(screen.getByRole("button", { name: "Mais próximos" }));
    expect(address()).toBe("/agricultores?sort=distance");
    await user.type(screen.getByRole("searchbox", FARMER_FIELD), "Boa Vista");
    await user.click(screen.getByRole("button", { name: "Buscar" }));
    await user.type(screen.getByRole("searchbox", { name: "Vende" }), "Alface{Enter}");
    await user.click(screen.getByRole("button", { name: "Até 5 km" }));

    expect(await screen.findByText("1 agricultor a até 5 km do seu prédio")).toBeVisible();
    expect(lastQuery()).toEqual({
      name: "Boa Vista",
      products: "Alface",
      max_distance_km: "5",
      sort: "distance",
      page: "1",
      page_size: "100",
    });
    const chosen = "/agricultores?name=Boa+Vista&products=Alface";
    expect(address()).toBe(`${chosen}&max_distance_km=5&sort=distance`);
    await user.click(screen.getByRole("button", { name: "Qualquer distância" }));
    expect(await screen.findByText("1 agricultor encontrado")).toBeVisible();
    expect(lastQuery()).not.toHaveProperty("max_distance_km");
    expect(address()).toBe(`${chosen}&max_distance_km=qualquer&sort=distance`);
    await user.click(screen.getByRole("button", { name: "Até 15 km" }));
    expect(await screen.findByText("1 agricultor a até 15 km do seu prédio")).toBeVisible();
    expect(address()).toBe(`${chosen}&sort=distance`);
  });

  it("stops at ten products", async () => {
    const nine = Array.from({ length: 9 }, (_, index) => `products=item${index}`);
    const url = `/agricultores?name=++${"n".repeat(250)}++&${nine.join("&")}`;
    const { api, user } = renderFarmers(pageOf([maria]), {}, url);
    await findCard("Maria S.");
    expect(api.to(FARMERS)[0].query.get("name")).toBe("n".repeat(200));
    const chips = screen.getByRole("list", { name: "Produtos procurados" });
    expect(within(chips).getAllByRole("listitem")).toHaveLength(9);

    await user.type(screen.getByRole("searchbox", { name: "Vende" }), "item9{Enter}");

    expect(await screen.findByText("Você já escolheu 10 produtos, o máximo.")).toBeVisible();
    expect(screen.queryByRole("searchbox", { name: "Vende" })).not.toBeInTheDocument();
    expect(within(chips).getAllByRole("listitem")).toHaveLength(10);
    expect(api.to(FARMERS).at(-1)!.query.getAll("products")).toHaveLength(10);
  });

  it("opens the products of a farmer", async () => {
    const products = { [PRODUCTS]: pageOf([laranja, mandioca]) };
    // o prédio sem o CEP no mapa não tem de onde medir a distância
    const noPoint = jsonResponse({ detail: NO_POINT }, 409);
    const { api, user } = renderFarmers(
      (sent) => (sent.query.has("max_distance_km") ? noPoint : pageOf([maria])),
      products,
    );
    expect(await screen.findByText(NO_POINT)).toBeVisible();
    await user.click(screen.getByRole("button", WITHOUT_DISTANCE));
    const card = await findCard("Maria S.");
    expect(screen.queryByText(NO_POINT)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", WITHOUT_DISTANCE)).not.toBeInTheDocument();
    expect(api.to(PRODUCTS)).toHaveLength(0);

    await user.click(within(card).getByRole("button", { name: "Ver produtos" }));

    expect(await within(card).findByRole("heading", { level: 3, name: "Laranja" })).toBeVisible();
    const row = within(card).getByRole("heading", { level: 3, name: "Mandioca" }).closest("li");
    expect(row).toHaveTextContent("1 kg disponível · Vence 30/11/2026");
    expect(api.to(PRODUCTS).map((sent) => sent.query.get("farmer_public_id"))).toEqual([
      "agricultor-1",
    ]);
  });
});
