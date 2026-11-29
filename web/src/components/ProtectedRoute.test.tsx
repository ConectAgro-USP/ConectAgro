import { screen } from "@testing-library/react";
import { Route, Routes } from "react-router";
import type { LinkStatus, ProfileRead, ProfileType } from "../api/profiles";
import {
  ana,
  anaAsBuyer,
  fakeAuth,
  jsonResponse,
  renderWithAuth,
  stubFetch,
  villageVilaVerdeMatch,
} from "../test/helpers";
import { ProtectedRoute } from "./ProtectedRoute";

function renderRoute(
  user: ProfileRead | null,
  allowedProfiles?: ProfileType[],
  allowUnlinked = false,
) {
  return renderWithAuth(
    <Routes>
      <Route path="/login" element={<p>Tela de entrada</p>} />
      <Route path="/" element={<p>Painel</p>} />
      <Route
        path="/restrita"
        element={
          <ProtectedRoute allowedProfiles={allowedProfiles} allowUnlinked={allowUnlinked}>
            <p>Área restrita</p>
          </ProtectedRoute>
        }
      />
    </Routes>,
    fakeAuth({ user }),
    "/restrita",
  );
}

describe("ProtectedRoute", () => {
  it("renders nothing while the session loads", () => {
    const { container } = renderWithAuth(
      <ProtectedRoute>
        <p>Área restrita</p>
      </ProtectedRoute>,
      fakeAuth({ loading: true }),
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("warns when the session could not be checked", () => {
    renderWithAuth(
      <ProtectedRoute>
        <p>Área restrita</p>
      </ProtectedRoute>,
      fakeAuth({ sessionError: true }),
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Erro ao verificar sua sessão");
  });

  it("sends a visitor to the login", () => {
    renderRoute(null);

    expect(screen.getByText("Tela de entrada")).toBeInTheDocument();
  });

  it("asks a user without profile to choose one", () => {
    renderRoute(ana);

    const question = "Como você vai usar o ConectAgro?";
    expect(screen.getByRole("heading", { name: question })).toBeInTheDocument();
  });

  it("shows the pending link instead of the page", () => {
    renderRoute(anaAsBuyer("PENDENTE"));

    expect(screen.getByRole("heading", { name: "Aguardando aprovação" })).toBeInTheDocument();
    expect(screen.queryByText("Área restrita")).not.toBeInTheDocument();
  });

  it("shows the rejected link instead of the page", async () => {
    stubFetch(jsonResponse([villageVilaVerdeMatch]));

    renderRoute(anaAsBuyer("RECUSADO"));

    expect(screen.getByRole("heading", { name: "Vínculo recusado" })).toBeInTheDocument();
    expect(await screen.findByText("Cond. Village Vila Verde")).toBeInTheDocument();
    expect(screen.queryByText("Área restrita")).not.toBeInTheDocument();
  });

  it.each<LinkStatus>(["PENDENTE", "RECUSADO"])(
    "lets the %s buyer in when the route allows unlinked residents",
    (status) => {
      renderRoute(anaAsBuyer(status), undefined, true);

      expect(screen.getByText("Área restrita")).toBeInTheDocument();
    },
  );

  it("checks the profile before letting an unlinked resident in", () => {
    renderRoute(anaAsBuyer("PENDENTE"), ["farmer"], true);

    expect(screen.getByRole("heading", { name: "Página não encontrada" })).toBeInTheDocument();
    expect(screen.queryByText("Área restrita")).not.toBeInTheDocument();
  });

  it("lets an approved buyer in", () => {
    renderRoute(anaAsBuyer("APROVADO"));

    expect(screen.getByText("Área restrita")).toBeInTheDocument();
  });

  it("shows page not found to another profile when the route is restricted", () => {
    renderRoute({ ...ana, profile_type: "farmer" }, ["apartment", "buyer"]);

    const title = screen.getByRole("heading", { name: "Página não encontrada" });
    expect(title).toBeInTheDocument();
    expect(screen.queryByText("Área restrita")).not.toBeInTheDocument();
    expect(screen.queryByText("Painel")).not.toBeInTheDocument();
  });

  it.each<ProfileType>(["apartment", "buyer"])(
    "lets the allowed %s profile in when the route is restricted",
    (profile) => {
      renderRoute({ ...anaAsBuyer("APROVADO"), profile_type: profile }, ["apartment", "buyer"]);

      expect(screen.getByText("Área restrita")).toBeInTheDocument();
    },
  );
});
