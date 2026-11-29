import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState, type ReactNode } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import type { ProfileRead } from "../api/profiles";
import { AuthContext } from "../auth/AuthContext";
import { ana, fakeAuth, jsonResponse, stubFetch } from "../test/helpers";
import { allowMotion, endStepAnimation } from "../test/stepAnimation";
import { SignUp } from "./SignUp";

interface SessionProps {
  reload: () => Promise<void>;
  children: ReactNode;
}

// a usuária entra na sessão quando a recarga termina
function Session({ reload, children }: Readonly<SessionProps>) {
  const [user, setUser] = useState<ProfileRead | null>(null);
  async function refreshUser() {
    await reload();
    setUser(ana);
  }
  return (
    <AuthContext.Provider value={fakeAuth({ user, refreshUser })}>{children}</AuthContext.Provider>
  );
}

function Arrival() {
  const { state } = useLocation() as { state: { step?: string } | null };
  return <p>Chegou com {state?.step ?? "nada"}</p>;
}

async function signUp(reload: () => Promise<void>) {
  allowMotion();
  const fetchMock = stubFetch(
    jsonResponse({ message: "Conta criada com sucesso", user_id: 1 }, 201),
    jsonResponse({ message: "Login realizado com sucesso" }),
  );
  render(
    <Session reload={reload}>
      <MemoryRouter initialEntries={["/cadastro"]}>
        <Routes>
          <Route path="/cadastro" element={<SignUp />} />
          <Route path="/" element={<Arrival />} />
        </Routes>
      </MemoryRouter>
    </Session>,
  );
  await userEvent.type(screen.getByLabelText("Nome completo"), "Ana Souza");
  await userEvent.type(screen.getByLabelText("E-mail"), "ana@example.com");
  await userEvent.type(screen.getByLabelText("Crie uma senha"), "senha-forte");
  await userEvent.type(screen.getByLabelText("Confirme sua senha"), "senha-forte");
  await userEvent.click(continueButton());
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  // folga para o login terminar, bem antes da saída por tempo
  await new Promise((resolve) => setTimeout(resolve, 50));
}

function continueButton() {
  return screen.getByRole("button", { name: "Continuar" });
}

describe("sign-up step animation", () => {
  it("reloads the user only after step 1 leaves", async () => {
    const reload = vi.fn().mockResolvedValue(undefined);
    await signUp(reload);

    expect(reload).not.toHaveBeenCalled();
    expect(continueButton()).toBeDisabled();

    endStepAnimation();

    expect(reload).toHaveBeenCalledOnce();
    expect(await screen.findByText("Chegou com forward")).toBeInTheDocument();
  });

  it("keeps step 1 out while the user reloads", async () => {
    await signUp(() => new Promise(() => {}));

    endStepAnimation();

    expect(screen.queryByRole("heading", { name: "Criar conta" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Continuar" })).not.toBeInTheDocument();
    expect(screen.getByText("Passo 1 de 3")).toBeInTheDocument();
  });

  it("brings step 1 back with the error when the reload fails", async () => {
    await signUp(() => Promise.reject(new Error("rede caiu")));

    endStepAnimation();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível falar com o servidor. Tente novamente",
    );
    expect(screen.getByRole("heading", { name: "Criar conta" })).toBeInTheDocument();
  });
});
