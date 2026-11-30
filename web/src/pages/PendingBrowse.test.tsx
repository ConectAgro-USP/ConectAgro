import { screen, within } from "@testing-library/react";
import { address } from "../test/address";
import { urlsOf } from "../test/helpers";
import { closedCalls, openAsResident, withinHeader } from "../test/visitor";

const LATER = "Você poderá registrar interesse depois que o síndico aprovar seu vínculo.";

describe("resident waiting for the building link", () => {
  it("pending resident sees the catalog at /", async () => {
    const { fetchMock } = openAsResident("/", "PENDENTE");

    expect(await screen.findByText("1 produto")).toBeVisible();
    expect(withinHeader().getByRole("link", { name: "Perfil" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Aguardando aprovação" })).toBeNull();
    expect(closedCalls(fetchMock)).toEqual([]);
  });

  it("pending resident sees the product without interest form", async () => {
    const { fetchMock } = openAsResident("/produtos/prod-123", "PENDENTE");

    expect(await screen.findByRole("heading", { name: "Mandioca Natural" })).toBeVisible();
    expect(screen.getByText("25 kg disponíveis")).toBeVisible();
    expect(screen.getByText(LATER)).toBeVisible();
    expect(screen.queryByLabelText(/Quantidade/)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Entrar para pedir" })).not.toBeInTheDocument();
    const urls = urlsOf(fetchMock);
    expect(urls.some((url) => url.startsWith("/api/interests"))).toBe(false);
    expect(urls.some((url) => url.endsWith("/contact"))).toBe(false);
    expect(closedCalls(fetchMock)).toEqual([]);
  });

  it("pending resident opens /perfil", () => {
    openAsResident("/perfil", "PENDENTE");

    expect(screen.getByRole("heading", { level: 1, name: "Meu perfil" })).toBeVisible();
    expect(screen.getByText("Morador aguardando aprovação")).toBeVisible();
    expect(address()).toBe("/perfil");
  });

  it("refused resident at /avaliar sees the refused form", async () => {
    openAsResident("/avaliar", "RECUSADO");

    expect(screen.getByRole("heading", { level: 1, name: "Vínculo recusado" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Pedir vínculo" })).toBeVisible();
    expect(withinHeader().getByRole("link", { name: "Perfil" })).toBeVisible();
    const main = within(screen.getByRole("main"));
    const home = main.getByRole("link", { name: "Voltar à página principal" });
    expect(home).toHaveAttribute("href", "/");
    expect(main.queryByRole("button", { name: "Sair" })).not.toBeInTheDocument();
    expect(await screen.findByLabelText("CNPJ do Prédio")).toHaveValue("50673649000144");
  });
});
