import { screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { fakeApi } from "../test/fakeApi";
import { ana, anaAsManager, jsonResponse, villageVilaVerde } from "../test/helpers";
import { renderPage } from "../test/render";
import { ProfileSetup } from "./ProfileSetup";

const PREVIEW = "GET /api/profiles/apartment/preview";
const APARTMENT = "POST /api/profiles/apartment";
const CNPJ = "50.673.649/0001-44";
// o mesmo CNPJ sem o último caractere, com 13 dos 14
const CNPJ_ONE_SHORT = CNPJ.slice(0, -1);

async function fillManagerForm(user: UserEvent, cnpj: string) {
  await user.click(screen.getByText("Sou síndico"));
  await user.click(screen.getByRole("button", { name: "Continuar" }));
  await user.type(screen.getByLabelText("Celular"), "11944644502");
  await user.type(screen.getByLabelText("CPF do síndico"), "52998224725");
  await user.type(screen.getByLabelText("CNPJ do Prédio"), cnpj);
}

describe("ProfileSetupManager", () => {
  it("looks the building up when the tax id is complete", async () => {
    const api = fakeApi({ [PREVIEW]: jsonResponse(villageVilaVerde) });
    const { user } = renderPage(<ProfileSetup />, { profile: ana });
    await fillManagerForm(user, CNPJ_ONE_SHORT);
    expect(api.to(PREVIEW)).toHaveLength(0);

    await user.type(screen.getByLabelText("CNPJ do Prédio"), CNPJ.slice(-1));

    expect(await screen.findByText("Cond. Village Vila Verde")).toBeInTheDocument();
    const address = "Rua Quatro, 251 - Vila Verde, Rio Grande da Serra";
    expect(screen.getByText(address)).toBeInTheDocument();
    expect(api.to(PREVIEW).map((sent) => sent.query.get("cnpj"))).toEqual([CNPJ]);
  });

  it("creates the building", async () => {
    const api = fakeApi({
      [PREVIEW]: jsonResponse(villageVilaVerde),
      [APARTMENT]: jsonResponse(anaAsManager, 201),
    });
    const { user } = renderPage(<ProfileSetup />, { profile: ana });
    await fillManagerForm(user, CNPJ);
    const zipCode = await screen.findByLabelText("CEP do Prédio");
    await user.clear(zipCode);
    await user.type(zipCode, "09450-001");

    await user.click(screen.getByRole("button", { name: "Concluir cadastro" }));

    expect(api.to(APARTMENT).map((sent) => sent.body)).toEqual([
      {
        cpf: "52998224725",
        cellphone: "11944644502",
        homephone: null,
        building_cnpj: CNPJ,
        zip_code: "09450-001",
      },
    ]);
  });

  it("asks for a complete tax id", async () => {
    const api = fakeApi({});
    const { user } = renderPage(<ProfileSetup />, { profile: ana });
    await fillManagerForm(user, CNPJ_ONE_SHORT);

    await user.click(screen.getByRole("button", { name: "Concluir cadastro" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Confira o CNPJ do prédio");
    expect(api.sent).toEqual([]);
  });
});
