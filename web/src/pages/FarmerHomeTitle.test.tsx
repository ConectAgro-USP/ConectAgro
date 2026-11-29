import { screen } from "@testing-library/react";
import { renderHome } from "../test/home";

describe("FarmerHome, the page title", () => {
  it("farmer home title greets the farmer", async () => {
    renderHome();

    expect(screen.getByRole("heading", { level: 1, name: "Olá, Ana" })).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    await screen.findByRole("region", { name: "Vendas a entregar" });
  });
});
