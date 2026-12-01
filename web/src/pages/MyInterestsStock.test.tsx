import { within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { findCard, interestsResponse, mandioca, renderInterests } from "../test/interests";
import { delivered } from "../test/productInterest";

const OVER_STOCK = "A quantidade informada excede o estoque disponível (20 kg).";

async function typeQuantity(card: HTMLElement, value: string) {
  const field = within(card).getByLabelText("Quantidade (kg)");
  await userEvent.clear(field);
  await userEvent.type(field, value);
}

describe("MyInterests, stock", () => {
  it("does not save more than the stock", async () => {
    const fetchMock = renderInterests(interestsResponse([mandioca]));
    const card = await findCard("Mandioca");
    const save = within(card).getByRole("button", { name: "Salvar" });

    await typeQuantity(card, "21");
    expect(within(card).getByRole("alert")).toHaveTextContent(OVER_STOCK);
    expect(save).toBeDisabled();

    await typeQuantity(card, "20");
    expect(within(card).queryByRole("alert")).not.toBeInTheDocument();
    expect(save).toBeEnabled();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("lets an open interest above the stock come down, but not go up", async () => {
    renderInterests(interestsResponse([{ ...mandioca, quantity: 25 }]));
    const card = await findCard("Mandioca");
    const save = within(card).getByRole("button", { name: "Salvar" });
    expect(within(card).queryByRole("alert")).not.toBeInTheDocument();

    await typeQuantity(card, "22");
    expect(within(card).queryByRole("alert")).not.toBeInTheDocument();
    expect(save).toBeEnabled();

    await typeQuantity(card, "26");
    expect(within(card).getByRole("alert")).toHaveTextContent(OVER_STOCK);
    expect(save).toBeDisabled();
  });

  it("keeps Pedir de novo locked above the stock", async () => {
    renderInterests(interestsResponse([{ ...mandioca, quantity: 25, purchase: delivered.purchase }]));
    const card = await findCard("Mandioca");
    const reorder = within(card).getByRole("button", { name: "Pedir de novo" });
    expect(within(card).getByRole("alert")).toHaveTextContent(OVER_STOCK);
    expect(reorder).toBeDisabled();

    await typeQuantity(card, "20");
    expect(within(card).queryByRole("alert")).not.toBeInTheDocument();
    expect(reorder).toBeEnabled();
  });
});
