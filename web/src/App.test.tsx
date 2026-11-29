import { screen } from "@testing-library/react";
import App from "./App";
import { address } from "./test/address";
import { fakeApi } from "./test/fakeApi";
import { anaAsFarmer } from "./test/helpers";
import { renderPage } from "./test/render";

describe("App", () => {
  it("sends the visitor to the login", () => {
    const api = fakeApi({});

    renderPage(<App />, { url: "/perfil" });

    expect(address()).toBe("/login?proximo=%2Fperfil");
    expect(screen.getByRole("heading", { name: "Entrar" })).toBeInTheDocument();
    expect(api.sent).toEqual([]);
  });

  it("tells another profile it has no access", () => {
    const api = fakeApi({});

    renderPage(<App />, { profile: anaAsFarmer, url: "/carrinho" });

    const heading = screen.getByRole("heading", { name: "Você não tem acesso a esta página" });
    expect(heading).toBeInTheDocument();
    expect(address()).toBe("/carrinho");
    expect(api.sent).toEqual([]);
  });
});
