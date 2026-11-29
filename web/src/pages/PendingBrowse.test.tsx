import { screen, within } from "@testing-library/react";
import type { LinkStatus } from "../api/profiles";
import { address } from "../test/address";
import { anaAsBuyer, fakeAuth } from "../test/helpers";
import { closedCalls, renderVisitorApp } from "../test/visitor";

const LATER = "Você poderá registrar interesse depois que o síndico aprovar seu vínculo.";

function openAs(url: string, status: LinkStatus) {
  return renderVisitorApp(url, {}, fakeAuth({ user: anaAsBuyer(status) }));
}

function header() {
  return within(screen.getByRole("banner"));
}

describe("resident waiting for the building link", () => {
  it("pending resident sees the catalog at /", async () => {
    const { fetchMock } = openAs("/", "PENDENTE");

    expect(await screen.findByText("1 produto")).toBeVisible();
    expect(header().getByRole("link", { name: "Perfil" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Aguardando aprovação" })).toBeNull();
    expect(closedCalls(fetchMock)).toEqual([]);
  });

  it("pending resident sees the product without interest form", async () => {
    const { fetchMock } = openAs("/produtos/prod-123", "PENDENTE");

    expect(await screen.findByRole("heading", { name: "Mandioca Natural" })).toBeVisible();
    expect(screen.getByText("25 kg disponíveis")).toBeVisible();
    expect(screen.getByText(LATER)).toBeVisible();
    expect(screen.queryByLabelText(/Quantidade/)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Entrar para pedir" })).not.toBeInTheDocument();
    const urls = fetchMock.mock.calls.map(([url]) => String(url));
    expect(urls.some((url) => url.startsWith("/api/interests"))).toBe(false);
    expect(urls.some((url) => url.endsWith("/contact"))).toBe(false);
    expect(closedCalls(fetchMock)).toEqual([]);
  });

  it("pending resident opens /perfil", () => {
    openAs("/perfil", "PENDENTE");

    expect(screen.getByRole("heading", { level: 1, name: "Meu perfil" })).toBeVisible();
    expect(screen.getByText("Morador aguardando aprovação")).toBeVisible();
    expect(address()).toBe("/perfil");
  });

  it("pending resident at /interesses sees the waiting screen inside the app", () => {
    const { fetchMock } = openAs("/interesses", "PENDENTE");

    const title = screen.getByRole("heading", { level: 1, name: "Aguardando aprovação" });
    expect(title).toBeVisible();
    expect(header().getByRole("link", { name: "Perfil" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Meus interesses" })).not.toBeInTheDocument();
    expect(address()).toBe("/interesses");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refused resident at /avaliar sees the refused form", async () => {
    openAs("/avaliar", "RECUSADO");

    expect(screen.getByRole("heading", { level: 1, name: "Vínculo recusado" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Pedir vínculo" })).toBeVisible();
    expect(header().getByRole("link", { name: "Perfil" })).toBeVisible();
    const main = within(screen.getByRole("main"));
    const home = main.getByRole("link", { name: "Voltar à página principal" });
    expect(home).toHaveAttribute("href", "/");
    expect(main.queryByRole("button", { name: "Sair" })).not.toBeInTheDocument();
    expect(await screen.findByLabelText("CNPJ do Prédio")).toHaveValue("50673649000144");
  });

  it("pending resident at /agricultores sees the wait and searches nothing", () => {
    const { fetchMock } = openAs("/agricultores", "PENDENTE");

    expect(screen.getByRole("heading", { name: "Aguardando aprovação" })).toBeVisible();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
