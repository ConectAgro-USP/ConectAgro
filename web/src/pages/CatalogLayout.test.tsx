import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ProfileRead } from "../api/profiles";
import { couve, feijao, renderCatalog, renderCatalogAs } from "../test/catalog";
import { deferred, pageOf } from "../test/farmers";
import { anaAsBuyer, anaAsManager } from "../test/helpers";

function column() {
  return within(screen.getByRole("complementary", { name: "Busca e filtros" }));
}

describe("Catalog layout", () => {
  it("approved resident sees the building under the title", async () => {
    renderCatalog("/", pageOf([feijao]));

    expect(await screen.findByText("1 produto")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Produtos disponíveis");
    expect(screen.getByText(/Comprando para/)).toHaveTextContent(
      "Comprando para Cond. Village Vila Verde",
    );
  });

  it("manager sees the building under the title", async () => {
    renderCatalogAs(anaAsManager);

    expect(await screen.findByText("1 produto")).toBeVisible();
    expect(screen.getByText(/Comprando para/)).toHaveTextContent(
      "Comprando para Cond. Village Vila Verde",
    );
  });

  it("keeps the last count in the title row, hidden, while the next page loads", async () => {
    const next = deferred();
    const fetchMock = renderCatalog("/", pageOf([feijao]));
    fetchMock.mockReturnValueOnce(next.promise);
    await screen.findByText("1 produto");

    const sort = column().getByRole("combobox", { name: "Ordenar por" });
    await userEvent.selectOptions(sort, "Menor preço");

    const row = within(screen.getByRole("heading", { level: 1 }).parentElement!);
    expect(row.getByText("1 produto")).toHaveAttribute("aria-hidden", "true");
    next.resolve(pageOf([couve, feijao]));
    expect(await row.findByText("2 produtos")).not.toHaveAttribute("aria-hidden");
  });

  it("keeps the last count hidden while a search from the column loads", async () => {
    const next = deferred();
    const fetchMock = renderCatalog("/", pageOf([feijao]));
    fetchMock.mockReturnValueOnce(next.promise);
    await screen.findByText("1 produto");

    const box = column().getByRole("searchbox", { name: "Buscar produto" });
    await userEvent.type(box, "Couve{Enter}");

    const title = await screen.findByRole("heading", { level: 1, name: "Resultados para “Couve”" });
    const row = within(title.parentElement!);
    expect(row.getByText("1 produto")).toHaveAttribute("aria-hidden", "true");
    next.resolve(pageOf([couve, feijao]));
    expect(await row.findByText("2 produtos")).not.toHaveAttribute("aria-hidden");
  });

  it.each([["pending", "PENDENTE"] as const, ["refused", "RECUSADO"] as const])(
    "%s resident does not see the building",
    async (_who, status) => {
      renderCatalogAs(anaAsBuyer(status));

      expect(await screen.findByText("1 produto")).toBeVisible();
      expect(screen.queryByText(/Comprando para/)).not.toBeInTheDocument();
    },
  );

  it.each<[string, ProfileRead]>([
    ["resident", anaAsBuyer("APROVADO")],
    ["manager", anaAsManager],
    ["pending resident", anaAsBuyer("PENDENTE")],
  ])("signed-in catalog has one product search, %s", async (_who, user) => {
    renderCatalogAs(user);

    expect(await screen.findByText("1 produto")).toBeVisible();
    expect(screen.getAllByRole("searchbox", { name: "Buscar produto" })).toHaveLength(1);
    expect(column().getByRole("searchbox", { name: "Buscar produto" })).toBeEnabled();
  });

  it("filters toggle opens the filter form", async () => {
    renderCatalog("/", pageOf([feijao]));
    await screen.findByText("1 produto");
    const button = column().getByRole("button", { name: "Filtrar" });
    const form = column().getByRole("form", { name: "Filtros" });
    expect(button).toHaveAttribute("aria-controls", form.id);
    expect(button).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(button);

    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByLabelText("Quantidade mínima")).toBeEnabled();
  });
});
