import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import App from "../App";
import type { ProfileRead } from "../api/profiles";
import { AuthProvider } from "../auth/AuthProvider";
import { address } from "../test/address";
import { anaAsBuyer, anaAsFarmer, fakeAuth, jsonResponse } from "../test/helpers";
import { interestsResponse } from "../test/interests";
import { Address } from "../test/RouterProbe";
import { renderVisitorApp, stubVisitorApi } from "../test/visitor";

function openAs(url: string, user: ProfileRead) {
  return renderVisitorApp(url, {}, fakeAuth({ user }));
}

// a primeira leitura do perfil vem pendente, as seguintes aprovadas
function stubApprovalOnSecondRead() {
  const visitorApi = stubVisitorApi();
  let reads = 0;
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input);
    if (url === "/api/profiles/me") {
      reads += 1;
      return jsonResponse(anaAsBuyer(reads === 1 ? "PENDENTE" : "APROVADO"));
    }
    if (url.startsWith("/api/interests/me")) return interestsResponse([]);
    return visitorApi(input, init);
  });
  vi.stubGlobal("fetch", fetchMock);
  return () => fetchMock.mock.calls.filter(([url]) => url === "/api/profiles/me");
}

describe("link status page", () => {
  it("waiting screen offers switch and home", () => {
    const { auth } = openAs("/vinculo", anaAsBuyer("PENDENTE"));

    expect(screen.getByRole("heading", { level: 1, name: "Aguardando aprovação" })).toBeVisible();
    expect(screen.getByText("Cond. Village Vila Verde")).toBeVisible();
    const main = within(screen.getByRole("main"));
    expect(main.getByRole("button", { name: "Trocar de prédio" })).toBeVisible();
    const home = main.getByRole("link", { name: "Voltar à página principal" });
    expect(home).toHaveAttribute("href", "/");
    expect(main.queryByRole("button", { name: "Sair" })).not.toBeInTheDocument();
    expect(main.queryByRole("button", { name: "Atualizar" })).not.toBeInTheDocument();
    expect(auth.refreshUser).toHaveBeenCalledOnce();
  });

  it("shows the refused resident the new request", () => {
    const { auth } = openAs("/vinculo", anaAsBuyer("RECUSADO"));

    expect(screen.getByRole("heading", { level: 1, name: "Vínculo recusado" })).toBeVisible();
    expect(auth.refreshUser).toHaveBeenCalledOnce();
  });

  it("vinculo redirects an approved resident home", async () => {
    const { auth } = openAs("/vinculo", anaAsBuyer("APROVADO"));

    expect(await screen.findByText("1 produto")).toBeVisible();
    expect(address()).toBe("/");
    expect(auth.refreshUser).not.toHaveBeenCalled();
  });

  it("shows another profile page not found", () => {
    openAs("/vinculo", anaAsFarmer);

    const title = screen.getByRole("heading", { level: 1, name: "Página não encontrada" });
    expect(title).toBeVisible();
    expect(address()).toBe("/vinculo");
  });

  it("opening /perfil refreshes the link status and unlocks pages", async () => {
    const profileReads = stubApprovalOnSecondRead();
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/perfil"]}>
          <App />
          <Address />
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(await screen.findByRole("heading", { name: "Meu perfil" })).toBeVisible();
    await waitFor(() => expect(profileReads()).toHaveLength(2));
    const banner = within(screen.getByRole("banner"));
    await userEvent.click(banner.getByRole("link", { name: "Interesses" }));

    expect(await screen.findByRole("heading", { name: "Meus interesses" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Aguardando aprovação" })).toBeNull();
    expect(profileReads()).toHaveLength(2);
  });
});
