import { screen } from "@testing-library/react";
import App from "../App";
import type { ProfileRead } from "../api/profiles";
import { anaAsBuyer, anaAsFarmer, fakeAuth, renderWithAuth, stubSilentApi } from "../test/helpers";

function openApp(url: string, user: ProfileRead) {
  stubSilentApi();
  renderWithAuth(<App />, fakeAuth({ user }), url);
}

describe("not found wordmark", () => {
  it("shows the wordmark under the leaf for an unknown address", () => {
    openApp("/nao-existe", anaAsBuyer("APROVADO"));

    expect(screen.getByRole("presentation").nextElementSibling).toHaveTextContent("ConectAgro");
  });

  it("shows the wordmark under the leaf on the page of another profile", () => {
    openApp("/necessidades", anaAsFarmer);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Página não encontrada");
    expect(screen.getByRole("presentation").nextElementSibling).toHaveTextContent("ConectAgro");
  });
});
