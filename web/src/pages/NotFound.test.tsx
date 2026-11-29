import { screen } from "@testing-library/react";
import App from "../App";
import type { LinkStatus } from "../api/profiles";
import { ana, anaAsBuyer, anaAsFarmer, fakeAuth, renderWithAuth } from "../test/helpers";

const NOT_FOUND = "Página não encontrada";

describe("unknown address", () => {
  it("shows the not found page inside the app, with a way back to the start", () => {
    renderWithAuth(<App />, fakeAuth({ user: anaAsFarmer }), "/pagina-que-nao-existe");

    expect(screen.getByRole("heading", { level: 1, name: NOT_FOUND })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voltar ao início" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Perfil" })).toBeInTheDocument();
  });

  it("shows the not found page for a deeper unknown address", () => {
    renderWithAuth(<App />, fakeAuth({ user: anaAsFarmer }), "/vendas/antigas/2020");

    expect(screen.getByRole("heading", { level: 1, name: NOT_FOUND })).toBeInTheDocument();
  });

  it("shows a visitor the not found page with the login button", () => {
    renderWithAuth(<App />, fakeAuth(), "/pagina-que-nao-existe");

    expect(screen.getByRole("heading", { level: 1, name: NOT_FOUND })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Entrar" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Perfil" })).not.toBeInTheDocument();
  });

  it("still asks a user without profile to choose one", () => {
    renderWithAuth(<App />, fakeAuth({ user: ana }), "/pagina-que-nao-existe");

    const question = "Como você vai usar o ConectAgro?";
    expect(screen.getByRole("heading", { name: question })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: NOT_FOUND })).not.toBeInTheDocument();
  });

  it("shows a pending resident the not found page inside the app", () => {
    renderWithAuth(<App />, fakeAuth({ user: anaAsBuyer("PENDENTE") }), "/pagina-que-nao-existe");

    expect(screen.getByRole("heading", { level: 1, name: NOT_FOUND })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Perfil" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Aguardando aprovação" })).not.toBeInTheDocument();
  });
});

describe("page of another profile", () => {
  it.each<[string, LinkStatus]>([
    ["pending", "PENDENTE"],
    ["refused", "RECUSADO"],
  ])("%s resident at /vendas sees page not found", (_name, status) => {
    renderWithAuth(<App />, fakeAuth({ user: anaAsBuyer(status) }), "/vendas");

    expect(screen.getByRole("heading", { level: 1, name: NOT_FOUND })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Aguardando aprovação" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Vínculo recusado" })).not.toBeInTheDocument();
  });
});
