import { screen } from "@testing-library/react";
import { address } from "../test/address";
import { fakeApi } from "../test/fakeApi";
import { anaAsBuyer, jsonResponse, signedOut } from "../test/helpers";
import { renderApp } from "../test/render";

describe("Login", () => {
  it("signs in and goes back to the page asked", async () => {
    const api = fakeApi({
      "GET /api/profiles/me": [signedOut(), jsonResponse(anaAsBuyer("APROVADO"))],
      "POST /api/auth/login": jsonResponse({ message: "Login realizado com sucesso" }),
    });
    const { user } = renderApp("/login?proximo=%2Fperfil");

    await user.type(await screen.findByLabelText("E-mail"), "ana@example.com");
    await user.type(screen.getByLabelText("Senha"), "senha-forte");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("heading", { name: "Meu perfil" })).toBeInTheDocument();
    expect(address()).toBe("/perfil");
    expect(api.to("POST /api/auth/login").map((sent) => sent.body)).toEqual([
      { email: "ana@example.com", password: "senha-forte" },
    ]);
  });

  it("remembers the page before leaving for Google", async () => {
    fakeApi({ "GET /api/profiles/me": signedOut() });
    const { user } = renderApp("/login?proximo=%2Fperfil");
    vi.stubGlobal("location", { href: "/" });

    await user.click(await screen.findByRole("button", { name: "Entrar com o Google" }));

    expect(sessionStorage.getItem("conectagro:proximo")).toBe("/perfil");
    expect(location.href).toBe("/api/auth/login/google");
  });
});
