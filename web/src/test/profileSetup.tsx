import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ProfileSetup } from "../pages/ProfileSetup";
import { typeInto } from "./buildings";
import { ana, fakeAuth, renderWithAuth } from "./helpers";

// marca o perfil no passo 2 e segue para o passo 3
export async function pickProfile(option: string) {
  await userEvent.click(screen.getByText(option));
  await userEvent.click(screen.getByRole("button", { name: "Continuar" }));
}

export async function chooseProfile(option: string) {
  const auth = fakeAuth({ user: ana });
  renderWithAuth(<ProfileSetup />, auth);
  await pickProfile(option);
  return auth;
}

// o passo 3 do morador com celular, CPF e apartamento já preenchidos
export async function openBuyerForm() {
  const auth = await chooseProfile("Quero comprar");
  await typeInto("Celular", "11944644502");
  await typeInto("CPF", "52998224725");
  await typeInto("Apartamento", "42");
  return auth;
}

export function conclude() {
  return userEvent.click(screen.getByRole("button", { name: "Concluir cadastro" }));
}
