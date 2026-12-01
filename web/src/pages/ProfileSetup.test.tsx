import { screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { fakeApi } from "../test/fakeApi";
import { ana, jsonResponse } from "../test/helpers";
import { renderPage } from "../test/render";
import { ProfileSetup } from "./ProfileSetup";

const FARMER = "POST /api/profiles/farmer";

async function concludeFarmerForm(user: UserEvent) {
  await user.click(screen.getByText("Quero vender"));
  await user.click(screen.getByRole("button", { name: "Continuar" }));
  await user.type(screen.getByLabelText("Celular"), "(11) 94464-4502");
  await user.type(screen.getByLabelText("Nome do sítio ou da horta"), "Sítio Boa Vista");
  await user.type(screen.getByLabelText("CEP do sítio"), "01310-200");
  await user.type(screen.getByLabelText("CPF"), "529.982.247-25");
  await user.click(screen.getByRole("button", { name: "Concluir cadastro" }));
}

describe("ProfileSetup", () => {
  it("creates the farmer profile", async () => {
    const api = fakeApi({ [FARMER]: jsonResponse({ ...ana, profile_type: "farmer" }, 201) });
    const { user } = renderPage(<ProfileSetup />, { profile: ana });

    await concludeFarmerForm(user);

    expect(api.to(FARMER).map((sent) => sent.body)).toEqual([
      {
        cpf: "529.982.247-25",
        cellphone: "(11) 94464-4502",
        homephone: null,
        farm_name: "Sítio Boa Vista",
        zip_code: "01310-200",
      },
    ]);
  });

  it("shows what is wrong with the document", async () => {
    const field = { loc: ["body", "cpf"], msg: "Value error, Não é um CPF válido" };
    const invalid = { detail: [field] };
    fakeApi({ [FARMER]: jsonResponse(invalid, 422) });
    const { user } = renderPage(<ProfileSetup />, { profile: ana });

    await concludeFarmerForm(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("CPF inválido");
  });
});
