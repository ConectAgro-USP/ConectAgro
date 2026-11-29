import { screen } from "@testing-library/react";
import { confirmBuilding, edificioBauru, NAME_SEARCH_WAIT, typeInto } from "../test/buildings";
import { fakeApi } from "../test/fakeApi";
import { ana, anaAsBuyer, jsonResponse } from "../test/helpers";
import { renderPage } from "../test/render";
import { ProfileSetup } from "./ProfileSetup";

const SEARCH = "GET /api/apartments";
const BUYER = "POST /api/profiles/buyer";
// um pouco mais que os 400 ms que a busca por nome espera
const NAME_SEARCH_DELAY = 500;

function pause(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

describe("ProfileSetupResident", () => {
  it("finds the building by name and asks to join", async () => {
    const api = fakeApi({
      [SEARCH]: jsonResponse([edificioBauru]),
      [BUYER]: jsonResponse(anaAsBuyer("PENDENTE"), 201),
    });
    const { user } = renderPage(<ProfileSetup />, { profile: ana });
    await user.click(screen.getByText("Quero comprar"));
    await user.click(screen.getByRole("button", { name: "Continuar" }));
    await typeInto("Celular", "11944644502");
    await typeInto("CPF", "52998224725");
    await typeInto("Apartamento", "42");

    await typeInto("Nome do prédio", "Ed");
    await pause(NAME_SEARCH_DELAY);
    expect(api.to(SEARCH)).toHaveLength(0);
    await typeInto("Nome do prédio", "i");
    await screen.findByLabelText("Este é o seu condomínio?", {}, NAME_SEARCH_WAIT);
    expect(screen.getByText("CEP 01310-200")).toBeVisible();
    await confirmBuilding();
    await user.click(screen.getByRole("button", { name: "Concluir cadastro" }));

    expect(api.to(SEARCH).map((sent) => sent.query.get("name"))).toEqual(["Edi"]);
    expect(api.to(BUYER).map((sent) => sent.body)).toEqual([
      {
        cpf: "52998224725",
        cellphone: "11944644502",
        homephone: null,
        apartment_public_id: edificioBauru.public_id,
        block: null,
        unit: "42",
      },
    ]);
  });
});
