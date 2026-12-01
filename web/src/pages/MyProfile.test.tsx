import { screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { fakeApi } from "../test/fakeApi";
import { anaAsFarmer, jsonResponse } from "../test/helpers";
import { renderPage } from "../test/render";
import { MyProfile } from "./MyProfile";

const SAVE = "PATCH /api/profiles/me";
const farmer = { ...anaAsFarmer, cellphone: "11987654321" };

function renderProfile() {
  return renderPage(<MyProfile />, { profile: farmer, url: "/perfil" });
}

async function replace(user: UserEvent, label: string, text: string) {
  const field = screen.getByLabelText(label);
  await user.clear(field);
  await user.type(field, text);
}

describe("MyProfile", () => {
  it("saves the profile", async () => {
    const renamed = { ...farmer.farmer, farm_name: "Horta da Ana" };
    const api = fakeApi({ [SAVE]: jsonResponse({ ...farmer, farmer: renamed }) });
    const { user } = renderProfile();
    await replace(user, "Nome do sítio ou da horta", "Horta da Ana");

    await user.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("Perfil atualizado")).toBeVisible();
    expect(api.to(SAVE).map((sent) => sent.body)).toEqual([
      {
        name: "Ana Souza",
        cellphone: "(11) 98765-4321",
        homephone: null,
        farm_name: "Horta da Ana",
        zip_code: "01310200",
      },
    ]);
  });

  it("gives the saved values back", async () => {
    const api = fakeApi({});
    const { user } = renderProfile();
    await replace(user, "Nome completo", "Outro Nome");
    await replace(user, "Celular", "11900000000");
    await replace(user, "Telefone Fixo (opcional)", "1133334444");
    await replace(user, "Nome do sítio ou da horta", "Horta da Ana");
    await replace(user, "CEP do sítio", "20040020");

    await user.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(screen.getByLabelText("Nome completo")).toHaveValue("Ana Souza");
    expect(screen.getByLabelText("Celular")).toHaveValue("(11) 98765-4321");
    expect(screen.getByLabelText("Telefone Fixo (opcional)")).toHaveValue("");
    expect(screen.getByLabelText("Nome do sítio ou da horta")).toHaveValue("Sítio Boa Vista");
    expect(screen.getByLabelText("CEP do sítio")).toHaveValue("01310200");
    expect(api.sent).toEqual([]);
  });
});
