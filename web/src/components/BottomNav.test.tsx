import { screen, within } from "@testing-library/react";
import { anaAsManager } from "../test/helpers";
import { renderPage } from "../test/render";
import { BottomNav } from "./BottomNav";

describe("BottomNav", () => {
  it("opens and closes the menu", async () => {
    const { user } = renderPage(<BottomNav />, { profile: anaAsManager });
    const more = screen.getByRole("button", { name: "Mais" });
    const panel = document.getElementById(more.getAttribute("aria-controls")!)!;
    expect(panel).not.toBeVisible();

    await user.click(more);

    expect(more).toHaveAttribute("aria-expanded", "true");
    expect(panel).toBeVisible();
    const links = within(panel).getAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Moradores", "/moradores"],
      ["Agricultores", "/agricultores"],
      ["Avaliações", "/avaliar"],
      ["Perfil", "/perfil"],
    ]);
    expect(within(panel).getByRole("button", { name: "Sair" })).toBeVisible();

    await user.keyboard("{Escape}");

    expect(panel).not.toBeVisible();
    expect(more).toHaveAttribute("aria-expanded", "false");
    expect(more).toHaveFocus();
  });
});
