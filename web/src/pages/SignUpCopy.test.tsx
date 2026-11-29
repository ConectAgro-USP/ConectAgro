import { screen } from "@testing-library/react";
import { ana, fakeAuth, renderWithAuth } from "../test/helpers";
import { chooseProfile } from "../test/profileSetup";
import { ProfileSetup } from "./ProfileSetup";
import { SignUp } from "./SignUp";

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
