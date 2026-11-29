import { screen } from "@testing-library/react";
import type { LinkStatus, ProfileRead } from "../api/profiles";
import { anaAsBuyer, anaAsFarmer, fakeAuth, renderWithAuth } from "../test/helpers";
import { MyProfile } from "./MyProfile";

function renderProfile(user: ProfileRead) {
  const auth = fakeAuth({ user });
  renderWithAuth(<MyProfile />, auth, "/perfil");
  return auth;
}

function renderResident(status: LinkStatus) {
  return renderProfile(anaAsBuyer(status));
}

describe("MyProfile, the link status", () => {
  it("pending resident sees the pending badge and Ver pedido", () => {
    const auth = renderResident("PENDENTE");

    expect(screen.getByText("Morador aguardando aprovação")).toBeVisible();
    expect(screen.getByRole("link", { name: "Ver pedido" })).toHaveAttribute("href", "/vinculo");
    expect(auth.refreshUser).toHaveBeenCalledOnce();
  });

  it("refused resident sees the refused badge and Ver pedido", () => {
    renderResident("RECUSADO");

    expect(screen.getByText("Morador com vínculo recusado")).toBeVisible();
    expect(screen.getByRole("link", { name: "Ver pedido" })).toHaveAttribute("href", "/vinculo");
  });

  it("approved resident has no Ver pedido link", () => {
    renderResident("APROVADO");

    expect(screen.getByText("Morador Verificado")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Ver pedido" })).not.toBeInTheDocument();
  });

  it("a farmer sees the profile type and no Ver pedido link", () => {
    renderProfile(anaAsFarmer);

    expect(screen.getByText("Agricultor")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Ver pedido" })).not.toBeInTheDocument();
  });

  it("shows the initial in the photo button when there is no photo", () => {
    renderResident("APROVADO");

    const button = screen.getByRole("button", { name: "Alterar foto do perfil" });
    expect(button).toHaveTextContent("A");
    expect(button.querySelector("img")).not.toBeInTheDocument();
  });
});
