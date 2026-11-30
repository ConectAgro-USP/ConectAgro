import { screen } from "@testing-library/react";
import { address } from "../test/address";
import { feijao } from "../test/catalog";
import { fakeApi } from "../test/fakeApi";
import { anaAsBuyer, jsonResponse, pageResponse } from "../test/helpers";
import { renderApp } from "../test/render";

describe("AppHeader", () => {
  it("signs out", async () => {
    const api = fakeApi({
      "GET /api/profiles/me": jsonResponse(anaAsBuyer("APROVADO")),
      "POST /api/auth/logout": jsonResponse({ message: "Logout realizado" }),
      "GET /api/products": pageResponse([feijao]),
    });
    const { user } = renderApp("/perfil");

    await user.click(await screen.findByRole("button", { name: "Sair" }));

    expect(await screen.findByRole("link", { name: "Ver produto Feijão carioca" })).toBeInTheDocument();
    // no início não há página para voltar, então o link vai limpo
    expect(screen.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/login");
    expect(address()).toBe("/");
    expect(api.to("POST /api/auth/logout")).toHaveLength(1);
  });
});
