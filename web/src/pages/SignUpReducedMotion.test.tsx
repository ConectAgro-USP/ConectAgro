import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fakeAuth, jsonResponse, renderWithAuth, stubFetch } from "../test/helpers";
import { SignUp } from "./SignUp";

describe("SignUp without motion", () => {
  it("keeps step 1 visible and Continuar disabled while the user reloads", async () => {
    stubFetch(
      jsonResponse({ message: "Conta criada com sucesso", user_id: 1 }, 201),
      jsonResponse({ message: "Login realizado com sucesso" }),
    );
    const refreshUser = vi.fn(() => new Promise<void>(() => {}));
    renderWithAuth(<SignUp />, fakeAuth({ refreshUser }), "/cadastro");
    await userEvent.type(screen.getByLabelText("Nome completo"), "Ana Souza");
    await userEvent.type(screen.getByLabelText("E-mail"), "ana@example.com");
    await userEvent.type(screen.getByLabelText("Crie uma senha"), "senha-forte");
    await userEvent.type(screen.getByLabelText("Confirme sua senha"), "senha-forte");

    await userEvent.click(screen.getByRole("button", { name: "Continuar" }));

    await waitFor(() => expect(refreshUser).toHaveBeenCalledOnce());
    // deixa o envio terminar, só a recarga do usuário segue pendente
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(screen.getByLabelText("E-mail")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Criar conta" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Continuar" })).toBeDisabled();
  });
});
