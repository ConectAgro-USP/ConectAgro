import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";
import type { ProfileRead } from "../api/profiles";
import {
  ana,
  anaAsBuyer,
  anaAsFarmer,
  anaAsManager,
  fakeAuth,
  renderWithAuth,
  stubSilentApi,
} from "../test/helpers";
import { Address } from "../test/RouterProbe";
import { renderVisitorApp } from "../test/visitor";
import { AppHeader, VisitorHeader } from "./AppHeader";

const resident = anaAsBuyer("APROVADO");

function renderVisitorHeader(url: string) {
  renderWithAuth(
    <>
      <VisitorHeader />
      <Address />
    </>,
    fakeAuth(),
    url,
  );
}

async function search(term: string) {
  await userEvent.type(screen.getByRole("searchbox", { name: "Buscar produto" }), `${term}{Enter}`);
}

describe("HeaderSearch", () => {
  it("lets the visitor search products", () => {
    renderVisitorHeader("/produtos/prod-123");

    const box = screen.getByRole("searchbox", { name: "Buscar produto" });
    expect(box).toBeEnabled();
    expect(box).toHaveAttribute("placeholder", "Buscar produto");
  });

  it.each<[string, ProfileRead]>([
    ["resident", resident],
    ["manager", anaAsManager],
    ["farmer", anaAsFarmer],
    ["user without a profile", ana],
  ])("shows no search to the %s", (_who, user) => {
    renderWithAuth(<AppHeader />, fakeAuth({ user }), "/");

    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("search")).not.toBeInTheDocument();
  });

  it("takes the search to the catalog", async () => {
    renderVisitorHeader("/produtos/prod-123");

    await search("couve");

    expect(screen.getByTestId("address")).toHaveTextContent(/^\/\?q=couve$/);
  });

  it("keeps the order and the filters chosen in the catalog", async () => {
    renderVisitorHeader("/?q=feijao&sort=lowest_price");
    const box = screen.getByRole("searchbox", { name: "Buscar produto" });
    expect(box).toHaveValue("feijao");

    await userEvent.clear(box);
    await search("couve");

    expect(screen.getByTestId("address")).toHaveTextContent(/^\/\?sort=lowest_price&q=couve$/);
  });

  it("searches the catalog from another page of the app", async () => {
    const { fetchMock } = renderVisitorApp("/produtos/prod-123");
    await screen.findByRole("heading", { name: "Mandioca Natural" });

    await search("mandioca");

    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent(
      "Resultados para “mandioca”",
    );
    expect(fetchMock).toHaveBeenCalledWith("/api/products?q=mandioca&page=1", expect.anything());
  });

  it("is never shown to a resident in the app", () => {
    stubSilentApi();
    renderWithAuth(<App />, fakeAuth({ user: resident }), "/");

    expect(within(screen.getByRole("banner")).queryByRole("search")).not.toBeInTheDocument();
  });
});
