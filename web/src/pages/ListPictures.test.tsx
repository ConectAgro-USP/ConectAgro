import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { pageResponse } from "../test/helpers";
import {
  findCard,
  interestsResponse,
  mandioca as interest,
  renderInterests,
} from "../test/interests";
import { alface, mandioca, renderNeeds } from "../test/needs";

describe("list pictures", () => {
  it("needs row checkbox still selects the whole row", async () => {
    renderNeeds(pageResponse([mandioca, alface]));
    const row = (await screen.findByRole("heading", { name: "Mandioca" })).closest("li")!;
    const checkbox = within(row).getByRole("checkbox");

    await userEvent.click(within(row).getByRole("heading", { name: "Mandioca" }));
    expect(checkbox).toBeChecked();
    await userEvent.click(row.querySelector("img")!);

    expect(checkbox).not.toBeChecked();
  });

  it("interest card keeps its product link", async () => {
    const withPicture = {
      ...interest,
      product: { ...interest.product!, picture_url: "https://example.com/mandioca.jpg" },
    };
    renderInterests(interestsResponse([withPicture]));

    const card = await findCard("Mandioca");

    expect(card.querySelector("img")).toHaveAttribute("src", "https://example.com/mandioca.jpg");
    expect(within(card).getByRole("link", { name: "Mandioca" })).toHaveAttribute(
      "href",
      "/produtos/produto-1",
    );
  });
});
