import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ProfileRead } from "../api/profiles";
import { feijao, renderCatalog } from "../test/catalog";
import { pageOf } from "../test/farmers";
import { anaAsBuyer, anaAsManager, fakeAuth, renderWithAuth, stubFetch } from "../test/helpers";
import { answerMyInterests } from "../test/interests";
import { Dashboard } from "./Dashboard";

function column() {
  return within(screen.getByRole("complementary", { name: "Busca e filtros" }));
}

function renderAs(user: ProfileRead) {
  stubFetch(pageOf([feijao]));
  answerMyInterests();
  renderWithAuth(<Dashboard />, fakeAuth({ user }));
}

describe("Catalog layout", () => {
  it("catalog has no slogan band", async () => {
    renderCatalog("/", pageOf([feijao]));

    expect(await screen.findByText("1 produto")).toBeVisible();
    const slogan = screen.queryByText("Conectando residências à agricultura familiar");
    expect(slogan).not.toBeInTheDocument();
  });

  it("approved resident sees the building under the title", async () => {
    renderCatalog("/", pageOf([feijao]));

    expect(await screen.findByText("1 produto")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Produtos disponíveis");
    expect(screen.getByText(/Comprando para/)).toHaveTextContent(
      "Comprando para Cond. Village Vila Verde",
    );
  });

  it("manager sees the building under the title", async () => {
    renderAs(anaAsManager);

    expect(await screen.findByText("1 produto")).toBeVisible();
    expect(screen.getByText(/Comprando para/)).toHaveTextContent(
      "Comprando para Cond. Village Vila Verde",
    );
  });

  it.each([["pending", "PENDENTE"] as const, ["refused", "RECUSADO"] as const])(
    "%s resident does not see the building",
    async (_who, status) => {
      renderAs(anaAsBuyer(status));

      expect(await screen.findByText("1 produto")).toBeVisible();
      expect(screen.queryByText(/Comprando para/)).not.toBeInTheDocument();
    },
  );

  it.each<[string, ProfileRead]>([
    ["resident", anaAsBuyer("APROVADO")],
    ["manager", anaAsManager],
    ["pending resident", anaAsBuyer("PENDENTE")],
  ])("signed-in catalog has one product search, %s", async (_who, user) => {
    renderAs(user);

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
