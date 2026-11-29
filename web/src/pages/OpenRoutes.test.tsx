import { screen } from "@testing-library/react";
import type { ProfileRead } from "../api/profiles";
import { address } from "../test/address";
import { ana, anaAsBuyer, anaAsFarmer, anaAsManager, fakeAuth } from "../test/helpers";
import { renderVisitorApp } from "../test/visitor";

const PROFILE_QUESTION = "Como você vai usar o ConectAgro?";

function openAs(url: string, user: ProfileRead | null) {
  return renderVisitorApp(url, {}, fakeAuth({ user }));
}

describe("pages that ask for a login", () => {
  it.each([
    ["/perfil", "/login?proximo=%2Fperfil"],
    ["/interesses", "/login?proximo=%2Finteresses"],
    ["/carrinho", "/login?proximo=%2Fcarrinho"],
    ["/vendas?mes=2026-11", "/login?proximo=%2Fvendas%3Fmes%3D2026-11"],
  ])("send a visitor at %s to the login with the way back", (url, login) => {
    const { fetchMock } = openAs(url, null);

    expect(screen.getByRole("heading", { name: "Entrar" })).toBeVisible();
    expect(address()).toBe(login);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keep the visitor on the home", async () => {
    openAs("/", null);

    expect(await screen.findByText("1 produto")).toBeVisible();
    expect(address()).toBe("/");
  });
});

describe("logged in users keep their start", () => {
  it("gives the farmer the farmer home", () => {
    openAs("/", anaAsFarmer);

    expect(screen.getByRole("heading", { level: 1, name: "Olá, Ana" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Entrar" })).not.toBeInTheDocument();
  });

  it.each([
    ["resident", anaAsBuyer("APROVADO")],
    ["manager", anaAsManager],
  ])("gives the %s the catalog of the building", async (_who, user) => {
    openAs("/", user);

    expect(await screen.findByText("1 produto")).toBeVisible();
    expect(screen.getByText("Cond. Village Vila Verde")).toBeVisible();
    expect(screen.getByRole("link", { name: "Perfil" })).toBeVisible();
  });

  it.each(["/", "/produtos/prod-123"])("asks a user without profile to set it up at %s", (url) => {
    openAs(url, ana);

    expect(screen.getByRole("heading", { name: PROFILE_QUESTION })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Entrar" })).not.toBeInTheDocument();
  });

  it("gives a refused resident the catalog", async () => {
    openAs("/", anaAsBuyer("RECUSADO"));

    expect(await screen.findByText("1 produto")).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Vínculo recusado" })).not.toBeInTheDocument();
  });

  it("gives a refused resident the product page", async () => {
    openAs("/produtos/prod-123", anaAsBuyer("RECUSADO"));

    expect(await screen.findByRole("heading", { name: "Mandioca Natural" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Vínculo recusado" })).not.toBeInTheDocument();
  });

  it("still shows another profile page not found", () => {
    openAs("/necessidades", anaAsFarmer);

    expect(screen.getByRole("heading", { name: "Página não encontrada" })).toBeVisible();
  });
});
