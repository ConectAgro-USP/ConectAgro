import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { address } from "../test/address";
import {
  findCard,
  joao,
  maria,
  PAGE,
  pageOf,
  renderFarmers,
  renderFarmersAt,
} from "../test/farmers";

function filtersColumn() {
  return screen.getByRole("complementary", { name: "Filtros" });
}

function column() {
  return within(filtersColumn());
}

describe("NearbyFarmers layout", () => {
  it("farmer filters live in one filters column", async () => {
    renderFarmersAt("/agricultores?products=Alface", pageOf([maria]));
    const card = await findCard("Maria S.");

    expect(screen.getAllByRole("complementary")).toHaveLength(1);
    const name = "Nome do agricultor ou do sítio";
    expect(column().getByRole("searchbox", { name })).toBeVisible();
    expect(column().getByRole("button", { name: "Buscar" })).toBeVisible();
    expect(column().getByRole("searchbox", { name: "Vende" })).toBeVisible();
    expect(column().getByRole("button", { name: "Adicionar" })).toBeVisible();
    const chips = column().getByRole("list", { name: "Produtos procurados" });
    expect(within(chips).getByRole("button", { name: "Remover Alface" })).toBeVisible();
    expect(column().getByRole("group", { name: "Distância" })).toBeVisible();
    expect(column().getByRole("group", { name: "Ordem" })).toBeVisible();
    expect(column().getByText(/Distância em linha reta/)).toBeVisible();
    const total = screen.getByText("1 agricultor a até 15 km do seu prédio");
    expect(filtersColumn()).not.toContainElement(total);
    expect(filtersColumn()).not.toContainElement(card);
    expect(filtersColumn().compareDocumentPosition(card)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("filters toggle opens the farmer filters", async () => {
    renderFarmers(pageOf([maria]));
    await findCard("Maria S.");
    const button = column().getByRole("button", { name: "Filtrar" });
    const panel = document.getElementById(button.getAttribute("aria-controls") ?? "");
    expect(panel).toContainElement(column().getByRole("group", { name: "Distância" }));
    expect(panel).toContainElement(column().getByRole("searchbox", { name: "Vende" }));
    expect(button).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");

    await userEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("filters toggle counts the filters in use, without the order", async () => {
    const url = "/agricultores?name=Maria&products=Alface&products=Couve&max_distance_km=5";
    renderFarmersAt(`${url}&sort=distance`, pageOf([maria]));
    await findCard("Maria S.");

    expect(column().getByRole("button", { name: "Filtros (3)" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("filters toggle counts any distance as a filter in use", async () => {
    renderFarmersAt("/agricultores?max_distance_km=qualquer", pageOf([maria]));
    await findCard("Maria S.");

    const distance = within(column().getByRole("group", { name: "Distância" }));
    const anyDistance = distance.getByRole("button", { name: "Qualquer distância" });
    expect(anyDistance).toHaveAttribute("aria-pressed", "true");
    expect(column().getByRole("button", { name: "Filtros (1)" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("distance pills still filter", async () => {
    const { fetchMock } = renderFarmers(pageOf([maria, joao]), pageOf([maria]));
    await findCard("João V.");
    const toggle = column().getByRole("button", { name: "Filtrar" });
    await userEvent.click(toggle);

    const distance = within(column().getByRole("group", { name: "Distância" }));
    await userEvent.click(distance.getByRole("button", { name: "Até 5 km" }));

    expect(address()).toBe("/agricultores?max_distance_km=5");
    expect(fetchMock.mock.calls[1][0]).toBe(`/api/farmers?max_distance_km=5&${PAGE}`);
    expect(distance.getByRole("button", { name: "Até 5 km" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(distance.getByRole("button", { name: "Até 15 km" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(await screen.findByText("1 agricultor a até 5 km do seu prédio")).toBeVisible();
    // o painel continua aberto para a pessoa escolher outro filtro
    expect(toggle).toHaveAccessibleName("Filtros (1)");
    expect(toggle).toHaveAttribute("aria-expanded", "true");
  });
});
