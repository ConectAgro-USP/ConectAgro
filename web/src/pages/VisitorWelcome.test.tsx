import { screen } from "@testing-library/react";
import type { ProfileRead } from "../api/profiles";
import { feijao } from "../test/catalog";
import { pageOf } from "../test/farmers";
import { anaAsBuyer, anaAsManager, fakeAuth, renderWithAuth, stubFetch } from "../test/helpers";
import { answerMyInterests } from "../test/interests";
import { renderVisitorApp } from "../test/visitor";
import { Dashboard } from "./Dashboard";

const SLOGAN = "Conectando residências à agricultura familiar";

function renderAs(user: ProfileRead) {
  stubFetch(pageOf([feijao]));
  answerMyInterests();
  renderWithAuth(<Dashboard />, fakeAuth({ user }));
}

describe("visitor welcome banner", () => {
  it("visitor sees the welcome banner", async () => {
    renderVisitorApp("/", { catalog: [pageOf([feijao])] });

    expect(await screen.findByText(SLOGAN)).toBeVisible();
    expect(await screen.findByRole("link", { name: "Feijão carioca" })).toBeVisible();
  });

  it("hides the large wordmark from screen readers", async () => {
    renderVisitorApp("/", { catalog: [pageOf([feijao])] });

    const wordmark = (await screen.findByText(SLOGAN)).previousElementSibling;
    expect(wordmark).toHaveAttribute("aria-hidden", "true");
    expect(wordmark).toHaveTextContent("ConectAgro");
  });

  it("keeps the page title right below the banner", async () => {
    renderVisitorApp("/", { catalog: [pageOf([feijao])] });

    const slogan = await screen.findByText(SLOGAN);
    const title = screen.getByRole("heading", { level: 1 });
    expect(title).toHaveTextContent("Produtos disponíveis");
    expect(slogan.compareDocumentPosition(title)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it.each<[string, ProfileRead]>([
    ["resident", anaAsBuyer("APROVADO")],
    ["manager", anaAsManager],
    ["pending resident", anaAsBuyer("PENDENTE")],
  ])("signed-in buyers do not see the welcome banner, %s", async (_who, user) => {
    renderAs(user);

    expect(await screen.findByText("1 produto")).toBeVisible();
    expect(screen.queryByText(SLOGAN)).not.toBeInTheDocument();
  });
});
