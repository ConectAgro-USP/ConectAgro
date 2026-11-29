import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ana, fakeAuth, renderWithAuth } from "../test/helpers";
import { ProfileSetup } from "./ProfileSetup";
import { SignUp } from "./SignUp";

async function chooseProfile(option: string) {
  renderWithAuth(<ProfileSetup />, fakeAuth({ user: ana }));
  await userEvent.click(screen.getByText(option));
  await userEvent.click(screen.getByRole("button", { name: "Continuar" }));
}

describe("sign-up copy", () => {
  it("step 2 is titled Seus interesses", () => {
    renderWithAuth(<ProfileSetup />, fakeAuth({ user: ana }));

    expect(screen.getByRole("heading", { name: "Seus interesses" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Como você vai usar o ConectAgro?" })).toBeVisible();
  });

  it("farmer step 3 is titled Seu sítio", async () => {
    await chooseProfile("Quero vender");

    expect(screen.getByRole("heading", { name: "Seu sítio" })).toBeInTheDocument();
  });

  it("manager step 3 is titled Seu prédio", async () => {
    await chooseProfile("Sou síndico");

    expect(screen.getByRole("heading", { name: "Seu prédio" })).toBeInTheDocument();
  });

  it.each([
    ["Quero vender", "CPF"],
    ["Sou síndico", "CPF do síndico"],
    ["Quero comprar", "CPF"],
  ])("cpf field has no hint after %s", async (option, label) => {
    await chooseProfile(option);

    expect(screen.getByLabelText(label)).not.toHaveAccessibleDescription();
  });

  it("building name field has no hint", async () => {
    await chooseProfile("Quero comprar");

    const field = screen.getByLabelText("Nome do prédio");
    expect(field).not.toHaveAccessibleDescription();
  });

  it("password keeps its hint", () => {
    renderWithAuth(<SignUp />, fakeAuth());

    const password = screen.getByLabelText("Crie uma senha");
    expect(password).toHaveAccessibleDescription("Pelo menos 8 caracteres.");
  });
});
