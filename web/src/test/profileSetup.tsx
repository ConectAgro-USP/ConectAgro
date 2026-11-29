import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ProfileSetup } from "../pages/ProfileSetup";
import { ana, fakeAuth, renderWithAuth } from "./helpers";

// marca o perfil no passo 2 e segue para o passo 3
export async function pickProfile(option: string) {
  await userEvent.click(screen.getByText(option));
  await userEvent.click(screen.getByRole("button", { name: "Continuar" }));
}

export async function chooseProfile(option: string) {
  renderWithAuth(<ProfileSetup />, fakeAuth({ user: ana }));
  await pickProfile(option);
}
