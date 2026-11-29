import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import type { ProfileRead } from "../api/profiles";
import { AuthProvider } from "../auth/AuthProvider";
import { MyProfile } from "../pages/MyProfile";
import { jsonResponse, stubFetch } from "./helpers";

export const PHOTO_URL = "/api/profiles/pictures/foto-1?v=0123456789ab";

// a sessão de verdade, para a foto salva chegar ao cartão do perfil
export async function renderProfileSession(user: ProfileRead, ...responses: Response[]) {
  const fetchMock = stubFetch(jsonResponse(user), ...responses);
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={["/perfil"]}>
        <MyProfile />
      </MemoryRouter>
    </AuthProvider>,
  );
  await screen.findByLabelText("Nome completo");
  return fetchMock;
}

export function photoButton() {
  return screen.getByRole("button", { name: "Alterar foto do perfil" });
}

export async function openPhoto() {
  await userEvent.click(photoButton());
  return screen.getByRole("dialog", { name: "Foto do perfil" });
}

// o fundo escuro em volta da janela
export function backdropOf(dialog: HTMLElement) {
  return dialog.parentElement!;
}

export async function waitForClose() {
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
}
