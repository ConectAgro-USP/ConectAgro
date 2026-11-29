import { screen } from "@testing-library/react";
import { Route, Routes, useLocation } from "react-router";
import App from "../App";
import type { LinkStatus, ProfileRead } from "../api/profiles";
import { ProtectedRoute } from "../components/ProtectedRoute";
import { anaAsBuyer, anaAsFarmer, fakeAuth, renderWithAuth, stubSilentApi } from "../test/helpers";

const NOT_FOUND = "Página não encontrada";

function PathProbe() {
  return <output aria-label="Endereço atual">{useLocation().pathname}</output>;
}

function openApp(url: string, user: ProfileRead) {
  stubSilentApi();
  renderWithAuth(
    <>
      <App />
      <PathProbe />
    </>,
    fakeAuth({ user }),
    url,
  );
}

function openFarmerOnlyRoute(user: ProfileRead) {
  renderWithAuth(
    <>
      <Routes>
        <Route
          path="/vendas"
          element={
            <ProtectedRoute allowedProfiles={["farmer"]}>
              <p>Minhas vendas</p>
            </ProtectedRoute>
          }
        />
      </Routes>
      <PathProbe />
    </>,
    fakeAuth({ user }),
    "/vendas",
  );
}

describe("page of another profile", () => {
  it("farmer at /necessidades sees page not found", () => {
    openApp("/necessidades", anaAsFarmer);

    expect(screen.getByRole("heading", { level: 1, name: NOT_FOUND })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voltar ao início" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Perfil" })).toBeInTheDocument();
  });

  it("resident at /carrinho sees page not found", () => {
    openApp("/carrinho", anaAsBuyer("APROVADO"));

    expect(screen.getByRole("heading", { level: 1, name: NOT_FOUND })).toBeInTheDocument();
  });

  it.each<[string, LinkStatus]>([
    ["pending", "PENDENTE"],
    ["refused", "RECUSADO"],
  ])("the farmer guard checks the profile before the %s link", (_name, status) => {
    openFarmerOnlyRoute(anaAsBuyer(status));

    expect(screen.getByRole("heading", { level: 1, name: NOT_FOUND })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Aguardando aprovação" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Vínculo recusado" })).not.toBeInTheDocument();
  });

  it("wrong profile page keeps its address", () => {
    openApp("/necessidades", anaAsFarmer);

    expect(screen.getByRole("status", { name: "Endereço atual" })).toHaveTextContent(
      "/necessidades",
    );
  });
});
