import { screen } from "@testing-library/react";
import { laranja } from "../../test/farmers";
import { anaAsBuyer, fakeAuth, renderWithAuth } from "../../test/helpers";
import { ProductRow } from "./ProductRow";

const rating = { average: 4.5, count: 2 };

function renderRow(details = false) {
  renderWithAuth(
    <ul>
      <ProductRow product={laranja} seller="Maria F." rating={rating} details={details} />
    </ul>,
    fakeAuth({ user: anaAsBuyer("APROVADO") }),
  );
  return screen.getByRole("listitem");
}

describe("ProductRow, simple and detailed versions", () => {
  it("catalog row hides description and stock", () => {
    const row = renderRow();

    expect(row).not.toHaveTextContent("Colhida nesta semana");
    expect(row).not.toHaveTextContent("30 kg disponíveis");
    expect(row).not.toHaveTextContent("Vence");
  });

  it("catalog row keeps seller, rating and price", () => {
    const row = renderRow();

    expect(screen.getByRole("heading", { level: 3, name: "Laranja" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Laranja" })).toHaveAttribute(
      "href",
      "/produtos/produto-1",
    );
    expect(row).toHaveTextContent("Vendido por Maria F.");
    expect(row).toHaveTextContent("4,5 de 5 (2 avaliações)");
    expect(row).toHaveTextContent("R$ 4,99 por quilo");
  });

  it("farmer list row keeps description and stock", () => {
    const row = renderRow(true);

    expect(row).toHaveTextContent("Colhida nesta semana");
    expect(row).toHaveTextContent("30 kg disponíveis · Vence 10/12/2026");
    expect(row).toHaveTextContent("R$ 4,99 por quilo");
  });
});
