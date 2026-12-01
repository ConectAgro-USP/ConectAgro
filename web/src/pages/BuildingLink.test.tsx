import { screen } from "@testing-library/react";
import { edificioBauru, NAME_SEARCH_WAIT, typeInto } from "../test/buildings";
import { fakeApi } from "../test/fakeApi";
import {
  anaAsBuyer,
  jsonResponse,
  villageVilaVerde,
  villageVilaVerdeMatch,
} from "../test/helpers";
import { renderApp, renderPage } from "../test/render";
import { PendingLink } from "./BuildingLink";

const SEARCH = "GET /api/apartments";
const LINK = "PATCH /api/profiles/me";

describe("BuildingLink", () => {
  it("moves the request to another building", async () => {
    const api = fakeApi({
      [SEARCH]: jsonResponse([edificioBauru]),
      [LINK]: jsonResponse(anaAsBuyer("PENDENTE")),
    });
    const { user } = renderPage(<PendingLink />, { profile: anaAsBuyer("PENDENTE") });
    await user.click(screen.getByRole("button", { name: "Trocar de prédio" }));
    await typeInto("Nome do prédio", "Bauru");
    await screen.findByText(edificioBauru.building_name, {}, NAME_SEARCH_WAIT);

    await user.click(screen.getByRole("button", { name: "Pedir vínculo" }));

    const waiting = await screen.findByRole("heading", { name: "Aguardando aprovação" });
    expect(waiting).toBeInTheDocument();
    expect(api.to(LINK).map((sent) => sent.body)).toEqual([
      { apartment_public_id: edificioBauru.public_id, block: "B", unit: "42" },
    ]);
  });

  it("asks again after a refusal", async () => {
    let asked = false;
    // como no servidor, o perfil fica pendente depois do pedido
    const api = fakeApi({
      "GET /api/profiles/me": () => jsonResponse(anaAsBuyer(asked ? "PENDENTE" : "RECUSADO")),
      [SEARCH]: jsonResponse([villageVilaVerdeMatch]),
      [LINK]: () => {
        asked = true;
        return jsonResponse(anaAsBuyer("PENDENTE"));
      },
    });
    const errors = vi.spyOn(console, "error");
    const { user } = renderApp("/vinculo");
    await screen.findByText(villageVilaVerdeMatch.building_name);

    await user.click(screen.getByRole("button", { name: "Pedir vínculo" }));

    const waiting = await screen.findByRole("heading", { name: "Aguardando aprovação" });
    expect(waiting).toBeInTheDocument();
    expect(api.to(SEARCH).map((sent) => sent.query.get("cnpj"))).toEqual([
      villageVilaVerde.building_cnpj,
    ]);
    expect(api.to(LINK).map((sent) => sent.body)).toEqual([
      { apartment_public_id: villageVilaVerde.public_id, block: "B", unit: "42" },
    ]);
    // o campo e a escolha do prédio não podem dividir a mesma chave
    expect(errors.mock.calls.flat().join(" ")).not.toMatch(/same key/);
  });
});
