import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { PageTitle, type Back } from "./PageTitle";

function renderTitle(back?: Back, children?: ReactNode) {
  render(
    <MemoryRouter>
      <PageTitle title="Meus produtos" back={back}>
        {children}
      </PageTitle>
    </MemoryRouter>,
  );
}

function follows(first: HTMLElement, second: HTMLElement): boolean {
  return Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
}

describe("PageTitle", () => {
  it("shows the title with no way back on a top level page", () => {
    renderTitle();

    expect(screen.getByRole("heading", { level: 1, name: "Meus produtos" })).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("links back to the parent page, before the title", () => {
    renderTitle({ to: "/avaliar", label: "Voltar às avaliações" });

    const back = screen.getByRole("link", { name: "Voltar às avaliações" });
    expect(back).toHaveAttribute("href", "/avaliar");
    expect(follows(back, screen.getByRole("heading", { level: 1 }))).toBe(true);
  });

  it("goes back to the list inside the same page", async () => {
    const onClick = vi.fn();
    renderTitle({ onClick, label: "Voltar aos meus produtos" });

    await userEvent.click(screen.getByRole("button", { name: "Voltar aos meus produtos" }));

    expect(onClick).toHaveBeenCalledOnce();
  });

  it("puts the action after the title", () => {
    renderTitle(undefined, <button type="button">Filtrar</button>);

    const action = screen.getByRole("button", { name: "Filtrar" });
    expect(follows(screen.getByRole("heading", { level: 1 }), action)).toBe(true);
  });
});
