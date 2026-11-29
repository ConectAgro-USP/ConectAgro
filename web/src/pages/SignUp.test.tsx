import { screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { fakeApi } from "../test/fakeApi";
import { ana, jsonResponse, signedOut } from "../test/helpers";
import { renderApp, renderPage } from "../test/render";
import { SignUp } from "./SignUp";

async function submitSignUp(user: UserEvent, password: string, confirmation: string) {
  await user.type(await screen.findByLabelText("Nome completo"), "Ana Souza");
  await user.type(screen.getByLabelText("E-mail"), "ana@example.com");
  await user.type(screen.getByLabelText("Crie uma senha"), password);
  await user.type(screen.getByLabelText("Confirme sua senha"), confirmation);
  await user.click(screen.getByRole("button", { name: "Continuar" }));
}

describe("SignUp", () => {
  it("stops when the passwords differ", async () => {
    const api = fakeApi({});
    const { user } = renderPage(<SignUp />, { url: "/cadastro" });

    await submitSignUp(user, "senha-forte", "senha-fraca");

    expect(screen.getByRole("alert")).toHaveTextContent("As senhas não são iguais");
    expect(api.sent).toEqual([]);
  });

  it("creates the account and asks for the profile", async () => {
    const api = fakeApi({
      "GET /api/profiles/me": [signedOut(), jsonResponse(ana)],
      "POST /api/auth/register": jsonResponse({ message: "Conta criada", user_id: 1 }, 201),
      "POST /api/auth/login": jsonResponse({ message: "Login realizado com sucesso" }),
    });
    const { user } = renderApp("/cadastro");

    await submitSignUp(user, "senha-forte", "senha-forte");

    const question = "Como você vai usar o ConectAgro?";
    expect(await screen.findByRole("heading", { name: question })).toBeInTheDocument();
    expect(api.sent.map((sent) => `${sent.method} ${sent.path}`)).toEqual([
      "GET /api/profiles/me",
      "POST /api/auth/register",
      "POST /api/auth/login",
      "GET /api/profiles/me",
    ]);
    expect(api.to("POST /api/auth/register")[0].body).toEqual({
      name: "Ana Souza",
      email: "ana@example.com",
      password: "senha-forte",
    });
    expect(api.to("POST /api/auth/login")[0].body).toEqual({
      email: "ana@example.com",
      password: "senha-forte",
    });
  });
});
