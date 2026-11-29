import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  ana,
  fakeAuth,
  jsonResponse,
  renderWithAuth,
  stubFetch,
  villageVilaVerdeMatch,
} from "../test/helpers";
import { address } from "../test/address";
import { Address } from "../test/RouterProbe";
import { ProfileSetup } from "./ProfileSetup";

function renderSetup() {
  const auth = fakeAuth({ user: ana });
  renderWithAuth(
    <>
      <ProfileSetup />
      <Address />
    </>,
    auth,
    "/interesses",
  );
  return auth;
}

function click(name: string) {
  return userEvent.click(screen.getByRole("button", { name }));
}

async function choose(option: string) {
  await userEvent.click(screen.getByText(option));
  await click("Continuar");
}

async function fillIn(label: string, text: string) {
  await userEvent.type(screen.getByLabelText(label), text);
}

function loginInstead() {
  return screen.getByRole("button", { name: "Faça login" }).closest("p");
}

describe("profile setup steps", () => {
  it("profile setup starts on step 2", () => {
    renderSetup();

    expect(screen.getByRole("heading", { name: "Seus interesses" })).toBeInTheDocument();
    expect(screen.getByText("Passo 2 de 3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Voltar" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Sair" })).not.toBeInTheDocument();
    expect(loginInstead()).toHaveTextContent("Já tem uma conta? Faça login");
  });

  it("back on step 2 shows the account read only", async () => {
    renderSetup();

    await click("Voltar");

    expect(screen.getByRole("heading", { name: "Criar conta" })).toBeInTheDocument();
    expect(screen.getByText("Passo 1 de 3")).toBeInTheDocument();
    const name = screen.getByLabelText("Nome completo");
    const email = screen.getByLabelText("E-mail");
    expect(name).toHaveValue("Ana Souza");
    expect(name).toHaveAttribute("readonly");
    expect(email).toHaveValue("ana@example.com");
    expect(email).toHaveAttribute("readonly");
    expect(screen.queryByLabelText(/senha/i)).not.toBeInTheDocument();
    expect(document.querySelector('input[type="password"]')).toBeNull();
    expect(loginInstead()).toHaveTextContent("Já tem uma conta? Faça login");
  });

  it("continue on the account review returns to step 2", async () => {
    const auth = renderSetup();
    await userEvent.click(screen.getByText("Quero vender"));
    await click("Voltar");

    await click("Continuar");

    expect(screen.getByRole("heading", { name: "Seus interesses" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Quero vender" })).toBeChecked();
    expect(auth.logout).not.toHaveBeenCalled();
  });

  it("login instead signs out and opens the login", async () => {
    const auth = renderSetup();

    await click("Faça login");

    expect(auth.logout).toHaveBeenCalledOnce();
    await waitFor(() => expect(address()).toBe("/login"));
  });

  it("step 3 offers login instead", async () => {
    const auth = renderSetup();
    await choose("Quero vender");

    expect(screen.getByText("Passo 3 de 3")).toBeInTheDocument();
    expect(loginInstead()).toHaveTextContent("Já tem uma conta? Faça login");
    await click("Faça login");

    expect(auth.logout).toHaveBeenCalledOnce();
    await waitFor(() => expect(address()).toBe("/login"));
  });

  it("resident goes to /vinculo after concluding", async () => {
    const buyer = { ...ana, profile_type: "buyer" as const };
    stubFetch(jsonResponse([villageVilaVerdeMatch]), jsonResponse(buyer, 201));
    const auth = renderSetup();
    await choose("Quero comprar");
    await userEvent.click(screen.getByRole("radio", { name: "Pelo CNPJ" }));

    await fillIn("Celular", "11944644502");
    await fillIn("CNPJ do Prédio", "50.673.649/0001-44");
    await fillIn("CPF", "52998224725");
    await fillIn("Apartamento", "42");
    await userEvent.click(await screen.findByLabelText("Este é o seu condomínio?"));
    await click("Concluir cadastro");

    await waitFor(() => expect(address()).toBe("/vinculo"));
    expect(auth.saveProfile).toHaveBeenCalledOnce();
  });
});
