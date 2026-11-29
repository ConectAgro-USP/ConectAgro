import { screen, within } from "@testing-library/react";
import type { ProfileRead } from "../api/profiles";
import { anaAsBuyer, anaAsFarmer, anaAsManager, fakeAuth, renderWithAuth } from "../test/helpers";
import { AppHeader, VisitorHeader } from "./AppHeader";

const SIGNED_IN: [string, ProfileRead][] = [
  ["resident", anaAsBuyer("APROVADO")],
  ["manager", anaAsManager],
  ["farmer", anaAsFarmer],
];

function mainMenu(): HTMLElement {
  return screen.getByRole("navigation", { name: "Menu principal" });
}

describe("header layout", () => {
  it("signed-in header has no product search", () => {
    for (const [, user] of SIGNED_IN) {
      const { unmount } = renderWithAuth(<AppHeader />, fakeAuth({ user }));

      expect(screen.queryByRole("search")).not.toBeInTheDocument();
      expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
      unmount();
    }
  });

  it("visitor header keeps the product search", () => {
    renderWithAuth(<VisitorHeader />, fakeAuth());

    const header = screen.getByRole("banner");
    expect(within(header).getByRole("searchbox", { name: "Buscar produto" })).toBeEnabled();
    expect(within(header).getByRole("link", { name: "Entrar" })).toBeInTheDocument();
  });

  it("nav items are only the page labels", () => {
    renderWithAuth(<AppHeader />, fakeAuth({ user: anaAsManager }));

    const labels = ["Início", "Necessidades", "Compras", "Moradores", "Agricultores", "Avaliações"];
    expect(mainMenu()).toHaveTextContent(new RegExp(`^${labels.join("")}$`));
    expect(screen.getByRole("banner")).not.toHaveTextContent("|");
  });

  it("account block keeps Perfil and Sair outside the nav", () => {
    renderWithAuth(<AppHeader />, fakeAuth({ user: anaAsManager }));

    const nav = mainMenu();
    expect(nav).not.toContainElement(screen.getByRole("link", { name: "Perfil" }));
    expect(nav).not.toContainElement(screen.getByRole("button", { name: "Sair" }));
    expect(nav).not.toContainElement(screen.getByRole("link", { name: /^Carrinho/ }));
  });

  it("marks Perfil as the current page", () => {
    renderWithAuth(<AppHeader />, fakeAuth({ user: anaAsFarmer }), "/perfil");

    expect(screen.getByRole("link", { name: "Perfil" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Início" })).not.toHaveAttribute("aria-current");
  });
});
