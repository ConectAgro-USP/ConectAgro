import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { allowMotion, endStepAnimation } from "../test/stepAnimation";
import { ana, fakeAuth, renderWithAuth } from "../test/helpers";
import { ProfileSetup } from "./ProfileSetup";

function renderSetup() {
  renderWithAuth(<ProfileSetup />, fakeAuth({ user: ana }));
}

function button(name: string) {
  return screen.getByRole("button", { name });
}

function heading(name: string) {
  return screen.getByRole("heading", { name });
}

describe("step animation", () => {
  it("continue keeps the step until the leave animation ends", async () => {
    allowMotion();
    renderSetup();

    await userEvent.click(button("Continuar"));

    expect(heading("Seus interesses")).toBeInTheDocument();
    expect(screen.getByText("Passo 2 de 3")).toBeInTheDocument();

    endStepAnimation();

    expect(heading("Seu apartamento")).toBeInTheDocument();
    expect(screen.getByText("Passo 3 de 3")).toBeInTheDocument();
  });

  it("buttons are disabled while the step leaves", async () => {
    allowMotion();
    renderSetup();

    await userEvent.click(button("Continuar"));

    expect(button("Voltar")).toBeDisabled();
    expect(button("Continuar")).toBeDisabled();

    endStepAnimation();
    await userEvent.click(button("Voltar"));

    expect(button("Voltar")).toBeDisabled();
    expect(button("Concluir cadastro")).toBeDisabled();

    endStepAnimation();

    expect(heading("Seus interesses")).toBeInTheDocument();
    expect(button("Continuar")).toBeEnabled();
  });

  it("double click on Continuar moves one step", async () => {
    allowMotion();
    renderSetup();
    await userEvent.click(button("Voltar"));
    endStepAnimation();
    expect(screen.getByText("Passo 1 de 3")).toBeInTheDocument();

    await userEvent.dblClick(button("Continuar"));
    // a segunda é o fim da entrada do passo 2
    endStepAnimation();
    endStepAnimation();

    expect(screen.getByText("Passo 2 de 3")).toBeInTheDocument();
    expect(button("Continuar")).toBeEnabled();
  });

  it("without matchMedia the step changes at once", async () => {
    renderSetup();

    await userEvent.click(button("Continuar"));

    expect(heading("Seu apartamento")).toBeInTheDocument();

    await userEvent.click(button("Voltar"));

    expect(heading("Seus interesses")).toBeInTheDocument();

    await userEvent.click(button("Voltar"));

    expect(heading("Criar conta")).toBeInTheDocument();
    expect(screen.getByText("Passo 1 de 3")).toBeInTheDocument();
  });
});
