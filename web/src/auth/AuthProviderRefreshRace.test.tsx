import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ProfileRead } from "../api/profiles";
import { ana, anaAsBuyer, jsonResponse, stubFetch } from "../test/helpers";
import { useAuth } from "./AuthContext";
import { AuthProvider } from "./AuthProvider";

const farmer: ProfileRead = { ...ana, profile_type: "farmer" };

function ShowSession() {
  const { user, profileType, refreshUser, saveProfile, logout } = useAuth();
  return (
    <>
      <p>{user ? `${user.name}, ${profileType ?? "nenhum"}` : "Sem sessão"}</p>
      <button onClick={() => refreshUser()}>Atualizar</button>
      <button onClick={() => saveProfile(Promise.resolve(farmer))}>Salvar</button>
      <button onClick={() => logout()}>Sair</button>
    </>
  );
}

function slowResponse() {
  let answer: (response: Response) => void = () => {};
  const response = new Promise<Response>((resolve) => {
    answer = resolve;
  });
  return { response, answer };
}

async function renderWithSlowRefresh(...after: Response[]) {
  const slow = slowResponse();
  const fetchMock = stubFetch(jsonResponse(ana));
  fetchMock.mockReturnValueOnce(slow.response);
  for (const response of after) fetchMock.mockResolvedValueOnce(response);
  render(
    <AuthProvider>
      <ShowSession />
    </AuthProvider>,
  );
  await screen.findByText("Ana Souza, nenhum");
  await userEvent.click(screen.getByRole("button", { name: "Atualizar" }));
  return slow;
}

describe("AuthProvider, a refresh that answers late", () => {
  it("does not bring the user back after the logout", async () => {
    const slow = await renderWithSlowRefresh(jsonResponse({ ok: true }));

    await userEvent.click(screen.getByRole("button", { name: "Sair" }));
    await screen.findByText("Sem sessão");
    await act(async () => slow.answer(jsonResponse(anaAsBuyer("APROVADO"))));

    expect(screen.getByText("Sem sessão")).toBeInTheDocument();
  });

  it("does not overwrite a profile saved after it started", async () => {
    const slow = await renderWithSlowRefresh();

    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await screen.findByText("Ana Souza, farmer");
    await act(async () => slow.answer(jsonResponse(ana)));

    expect(screen.getByText("Ana Souza, farmer")).toBeInTheDocument();
  });
});
