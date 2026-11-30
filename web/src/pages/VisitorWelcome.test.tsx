import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ProfileRead } from "../api/profiles";
import { feijao, renderCatalogAs } from "../test/catalog";
import { pageOf } from "../test/farmers";
import { anaAsBuyer, anaAsManager } from "../test/helpers";
import { renderVisitorApp } from "../test/visitor";

const SLOGAN = "Conectando residências à agricultura familiar";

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

  it("page title comes after the welcome banner", async () => {
    renderVisitorApp("/", { catalog: [pageOf([feijao])] });

    const slogan = await screen.findByText(SLOGAN);
    const title = screen.getByRole("heading", { level: 1 });
    expect(title).toHaveTextContent("Produtos disponíveis");
    expect(slogan.compareDocumentPosition(title)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("hides the welcome banner while the visitor sees search results", async () => {
    renderVisitorApp("/?q=Mandioca", { catalog: [pageOf([feijao])] });

    const title = await screen.findByRole("heading", { level: 1 });
    expect(title).toHaveTextContent("Resultados para “Mandioca”");
    expect(await screen.findByRole("link", { name: "Feijão carioca" })).toBeVisible();
    expect(screen.queryByText(SLOGAN)).not.toBeInTheDocument();
  });

  it("hides the welcome banner once the visitor searches", async () => {
    renderVisitorApp("/", { catalog: [pageOf([feijao])] });
    await screen.findByText(SLOGAN);

    const [box] = screen.getAllByRole("searchbox", { name: "Buscar produto" });
    await userEvent.type(box, "Mandioca{Enter}");

    expect(await screen.findByRole("heading", { name: "Resultados para “Mandioca”" })).toBeVisible();
    expect(screen.queryByText(SLOGAN)).not.toBeInTheDocument();
  });

  it.each([
    ["a sort order", "/?sort=lowest_price"],
    ["an expiration date", "/?expiration_from=2026-12-20"],
    ["a minimum quantity", "/?min_quantity=5"],
    ["a blank search term", "/?q=%20"],
  ])("keeps the welcome banner with %s in the address", async (_what, url) => {
    renderVisitorApp(url, { catalog: [pageOf([feijao])] });

    expect(await screen.findByText(SLOGAN)).toBeVisible();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Produtos disponíveis");
  });

  it.each<[string, ProfileRead]>([
    ["resident", anaAsBuyer("APROVADO")],
    ["manager", anaAsManager],
    ["pending resident", anaAsBuyer("PENDENTE")],
  ])("signed-in buyers do not see the welcome banner, %s", async (_who, user) => {
    renderCatalogAs(user);

    expect(await screen.findByText("1 produto")).toBeVisible();
    expect(screen.queryByText(SLOGAN)).not.toBeInTheDocument();
  });
});
