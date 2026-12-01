import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { couve, feijao, renderCatalog } from "../test/catalog";
import { deferred, pageOf } from "../test/farmers";
import { jsonResponse } from "../test/helpers";

type Held = ReturnType<typeof deferred>;

// a região da linha avisa o leitor de tela enquanto a lista muda
function regionOf(name: string): Element | null {
  return screen.getByRole("link", { name }).closest("[aria-busy]");
}

function sortBy(label: string) {
  return userEvent.selectOptions(screen.getByRole("combobox", { name: "Ordenar por" }), label);
}

// as respostas vão para os primeiros pedidos, e o seguinte fica esperando
async function renderHeld(...answers: Response[]): Promise<Held> {
  const next = deferred();
  const fetchMock = renderCatalog("/", ...answers);
  fetchMock.mockReturnValueOnce(next.promise);
  await screen.findByRole("link", { name: "Feijão carioca" });
  return next;
}

async function expectOldRowsUntil(next: Held) {
  expect(regionOf("Feijão carioca")).toHaveAttribute("aria-busy", "true");
  expect(screen.queryByRole("link", { name: "Couve" })).not.toBeInTheDocument();
  next.resolve(pageOf([couve]));

  expect(await screen.findByRole("link", { name: "Couve" })).toBeInTheDocument();
  expect(regionOf("Couve")).toHaveAttribute("aria-busy", "false");
  expect(screen.queryByRole("link", { name: "Feijão carioca" })).not.toBeInTheDocument();
}

describe("Catalog, the list while the next page loads", () => {
  it("keeps the old products, busy, while a new order loads", async () => {
    const next = await renderHeld(pageOf([feijao]));

    await sortBy("Menor preço");

    await expectOldRowsUntil(next);
  });

  it("keeps the old products, busy, while new filters load", async () => {
    const next = await renderHeld(pageOf([feijao]));

    await userEvent.type(screen.getByLabelText("Quantidade mínima"), "12");
    await userEvent.click(screen.getByRole("button", { name: "Aplicar filtros" }));

    await expectOldRowsUntil(next);
  });

  it("keeps the old products, busy, while a new search word loads", async () => {
    const next = await renderHeld(pageOf([feijao]));

    const box = screen.getByRole("searchbox", { name: "Buscar produto" });
    await userEvent.type(box, "couve{Enter}");

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Resultados para “couve”");
    await expectOldRowsUntil(next);
  });

  it("puts new rows in place of the old ones, even for a product in both lists", async () => {
    const next = await renderHeld(pageOf([feijao]));
    const old = screen.getByRole("link", { name: "Feijão carioca" });

    await sortBy("Menor preço");
    next.resolve(pageOf([couve, feijao]));

    await screen.findByRole("link", { name: "Couve" });
    expect(screen.getByRole("link", { name: "Feijão carioca" })).not.toBe(old);
  });

  it("leaves the products and the count alone while more products load", async () => {
    const next = await renderHeld(pageOf([feijao], 1, 2, 2));
    const old = screen.getByRole("link", { name: "Feijão carioca" });

    await userEvent.click(screen.getByRole("button", { name: "Mostrar mais produtos" }));

    expect(regionOf("Feijão carioca")).toHaveAttribute("aria-busy", "false");
    expect(screen.getByText("2 produtos")).not.toHaveAttribute("aria-hidden");
    next.resolve(pageOf([couve], 2, 2, 2));
    expect(await screen.findByRole("link", { name: "Couve" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Feijão carioca" })).toBe(old);
  });

  it("drops the old products when a new order fails, and hides the old count", async () => {
    const next = await renderHeld(pageOf([feijao]), jsonResponse({}, 500));

    await sortBy("Menor preço");

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Feijão carioca" })).not.toBeInTheDocument();
    expect(screen.getByText("1 produto")).toHaveAttribute("aria-hidden", "true");
    await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(screen.getByText("1 produto")).toHaveAttribute("aria-hidden", "true");
    next.resolve(pageOf([couve, feijao]));
    expect(await screen.findByText("2 produtos")).not.toHaveAttribute("aria-hidden");
  });
});
