import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";
import type { LinkStatus } from "../api/profiles";
import { address } from "../test/address";
import {
  anaAsBuyer,
  fakeAuth,
  jsonResponse,
  renderWithAuth,
  stubFetch,
  villageVilaVerdeMatch,
} from "../test/helpers";
import { renderVisitorApp } from "../test/visitor";

const WAITING = "Aguardando aprovação";
const HOME = "Voltar à página principal";

function openAs(url: string, status: LinkStatus) {
  return renderVisitorApp(url, {}, fakeAuth({ user: anaAsBuyer(status) }));
}

// o formulário do recusado busca o prédio do pedido anterior
async function openRefused(url: string) {
  stubFetch(jsonResponse([villageVilaVerdeMatch]));
  renderWithAuth(<App />, fakeAuth({ user: anaAsBuyer("RECUSADO") }), url);
  await screen.findByText("Cond. Village Vila Verde");
}

function header() {
  return within(screen.getByRole("banner"));
}

function expectWaitingFullPage() {
  expect(screen.getByRole("heading", { level: 1, name: WAITING })).toBeVisible();
  expectFullPage();
}

// sem cabeçalho e sem barra inferior, com a folha e a marca no topo
function expectFullPage() {
  expect(screen.queryByRole("banner")).not.toBeInTheDocument();
  expect(screen.queryByRole("navigation", { name: "Menu principal" })).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Perfil" })).not.toBeInTheDocument();
  expect(screen.getByRole("presentation").nextElementSibling).toHaveTextContent("ConectAgro");
}

async function expectCatalogWithHeader() {
  expect(await screen.findByText("1 produto")).toBeVisible();
  expect(address()).toBe("/");
  expect(header().getByRole("link", { name: "Perfil" })).toBeVisible();
  expect(header().getByRole("button", { name: "Sair" })).toBeVisible();
}

describe("pending resident, the waiting screen as a full page", () => {
  it("pending resident sees the waiting screen as a full page at /vinculo", () => {
    openAs("/vinculo", "PENDENTE");

    expectWaitingFullPage();
  });

  it.each(["/interesses", "/agricultores", "/avaliar"])(
    "pending resident sees the full page waiting screen at %s",
    (url) => {
      const { fetchMock } = openAs(url, "PENDENTE");

      expectWaitingFullPage();
      expect(address()).toBe(url);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("pending resident keeps the header on the catalog", async () => {
    openAs("/vinculo", "PENDENTE");

    await userEvent.click(screen.getByRole("link", { name: HOME }));
    await expectCatalogWithHeader();
    await userEvent.click(header().getByRole("link", { name: "Interesses" }));

    expectWaitingFullPage();
    expect(address()).toBe("/interesses");
  });

  it("pending resident goes between the product, the profile and the wait", async () => {
    openAs("/produtos/prod-123", "PENDENTE");
    expect(await screen.findByRole("heading", { name: "Mandioca Natural" })).toBeVisible();
    expect(header().getByRole("button", { name: "Sair" })).toBeVisible();

    await userEvent.click(header().getByRole("link", { name: "Avaliações" }));
    expectWaitingFullPage();
    await userEvent.click(screen.getByRole("link", { name: HOME }));
    await expectCatalogWithHeader();
    await userEvent.click(header().getByRole("link", { name: "Perfil" }));
    expect(screen.getByRole("heading", { level: 1, name: "Meu perfil" })).toBeVisible();
    await userEvent.click(screen.getByRole("link", { name: "Ver pedido" }));

    expectWaitingFullPage();
    expect(address()).toBe("/vinculo");
  });

  it("pending resident at /vendas still sees page not found in the app", () => {
    openAs("/vendas", "PENDENTE");

    const title = screen.getByRole("heading", { level: 1, name: "Página não encontrada" });
    expect(title).toBeVisible();
    expect(header().getByRole("link", { name: "Perfil" })).toBeVisible();
  });

  it("switch building from the waiting screen stays a full page", async () => {
    openAs("/vinculo", "PENDENTE");

    await userEvent.click(screen.getByRole("button", { name: "Trocar de prédio" }));

    expect(screen.getByRole("heading", { level: 1, name: "Trocar de prédio" })).toHaveFocus();
    expectFullPage();
  });
});

describe("refused resident, the new request inside the app", () => {
  it("refused resident keeps the app header", async () => {
    await openRefused("/interesses");

    expect(screen.getByRole("heading", { level: 1, name: "Vínculo recusado" })).toBeVisible();
    expect(header().getByRole("link", { name: "Perfil" })).toBeVisible();
    expect(header().getByRole("navigation", { name: "Menu principal" })).toBeInTheDocument();
  });

  it("refused form puts Pedir vínculo above Voltar à página principal", async () => {
    await openRefused("/vinculo");

    const ask = screen.getByRole("button", { name: "Pedir vínculo" });
    const home = screen.getByRole("link", { name: HOME });
    expect(ask.compareDocumentPosition(home) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(home).toHaveAttribute("href", "/");
  });
});
