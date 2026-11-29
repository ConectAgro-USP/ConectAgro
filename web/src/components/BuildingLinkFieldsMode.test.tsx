import { screen } from "@testing-library/react";
import { useBuildingLink } from "../hooks/useBuildingLink";
import { edificioBauru, searchByCnpj, searchByName, typeInto } from "../test/buildings";
import { ana, fakeAuth, jsonResponse, renderWithAuth, stubFetch } from "../test/helpers";
import { BuildingLinkFields } from "./BuildingLinkFields";

function Fields() {
  const link = useBuildingLink({ cnpj: "", block: "", unit: "" });
  return <BuildingLinkFields link={link} />;
}

describe("BuildingLinkFields, switching the search mode", () => {
  it("leaves only the name field after a CNPJ search with a result", async () => {
    stubFetch(jsonResponse([edificioBauru]));
    renderWithAuth(<Fields />, fakeAuth({ user: ana }));
    await searchByCnpj();
    await typeInto("CNPJ do Prédio", edificioBauru.building_cnpj);
    expect(await screen.findByText("Edifício Bauru")).toBeInTheDocument();

    await searchByName();

    expect(screen.queryByLabelText("CNPJ do Prédio")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Nome do prédio")).toHaveValue("");
    // o nome do prédio, o bloco e o apartamento
    expect(screen.getAllByRole("textbox")).toHaveLength(3);
  });
});
