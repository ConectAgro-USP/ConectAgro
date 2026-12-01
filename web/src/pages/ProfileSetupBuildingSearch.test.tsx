import { screen, waitFor } from "@testing-library/react";
import {
  edificioBauru,
  NAME_SEARCH_WAIT,
  searchByCnpj,
  searchByName,
  typeInto,
} from "../test/buildings";
import {
  ana,
  jsonResponse,
  sentBody,
  stubFetch,
  villageVilaVerdeMatch,
} from "../test/helpers";
import { conclude, openBuyerForm } from "../test/profileSetup";

describe("building search on sign-up", () => {
  it("sends the only building found by name, shown with its address and CEP", async () => {
    const fetchMock = stubFetch(
      jsonResponse([villageVilaVerdeMatch]),
      jsonResponse({ ...ana, profile_type: "buyer" }, 201),
    );
    const auth = await openBuyerForm();

    await typeInto("Nome do prédio", " vila verde");
    expect(await screen.findByText("CEP 09450-000", {}, NAME_SEARCH_WAIT)).toBeInTheDocument();
    expect(screen.getByText(/^Rua Quatro, 251/)).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    await conclude();

    await waitFor(() => expect(auth.saveProfile).toHaveBeenCalledOnce());
    expect(fetchMock.mock.calls[0][0]).toBe("/api/apartments?name=vila+verde");
    expect(sentBody(fetchMock, 1)).toMatchObject({
      apartment_public_id: villageVilaVerdeMatch.public_id,
    });
  });

  it("lets the buyer pick one of the buildings with the name", async () => {
    stubFetch(jsonResponse([villageVilaVerdeMatch, edificioBauru]));
    await openBuyerForm();

    await typeInto("Nome do prédio", "Edif");

    const group = await screen.findByRole(
      "group",
      { name: "Qual destes é o seu prédio?" },
      NAME_SEARCH_WAIT,
    );
    expect(group).toHaveTextContent("CEP 01310-200");
    expect(screen.getByRole("radio", { name: /^Edifício Bauru/ })).toBeInTheDocument();
  });

  it("still finds the building by CNPJ", async () => {
    const fetchMock = stubFetch(jsonResponse([edificioBauru]));
    await openBuyerForm();

    await searchByCnpj();
    await typeInto("CNPJ do Prédio", "60.701.190/0001-04");

    expect(await screen.findByText("Edifício Bauru")).toBeInTheDocument();
    expect(fetchMock.mock.calls[0][0]).toBe("/api/apartments?cnpj=60.701.190%2F0001-04");
  });

  it("tells the buyer when no building has the name", async () => {
    const fetchMock = stubFetch(jsonResponse([]));
    const auth = await openBuyerForm();

    await typeInto("Nome do prédio", "Solar das Flores");
    const alert = await screen.findByRole("alert", {}, NAME_SEARCH_WAIT);
    await conclude();

    expect(alert).toHaveTextContent("Nenhum prédio cadastrado com este nome");
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(auth.saveProfile).not.toHaveBeenCalled();
  });

  it("asks for at least 3 letters before searching", async () => {
    const fetchMock = stubFetch();
    await openBuyerForm();

    await typeInto("Nome do prédio", "Vi");
    await conclude();

    expect(screen.getByRole("alert")).toHaveTextContent("Informe ao menos 3 letras do nome");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows the API refusal of a short name and does not repeat it", async () => {
    const short = { detail: "Informe ao menos 3 letras do nome do prédio" };
    const fetchMock = stubFetch(jsonResponse(short, 422));
    await openBuyerForm();

    await typeInto("Nome do prédio", "Ed.ª");
    const alert = await screen.findByRole("alert", {}, NAME_SEARCH_WAIT);
    await conclude();

    expect(alert).toHaveTextContent("Informe ao menos 3 letras do nome do prédio");
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("sends only the building on screen when the search mode changes", async () => {
    const fetchMock = stubFetch(
      jsonResponse([villageVilaVerdeMatch]),
      jsonResponse({ ...ana, profile_type: "buyer" }, 201),
    );
    const auth = await openBuyerForm();
    await typeInto("Nome do prédio", "Village");
    await screen.findByText("CEP 09450-000", {}, NAME_SEARCH_WAIT);

    await searchByCnpj();
    expect(screen.queryByText("CEP 09450-000")).not.toBeInTheDocument();
    await conclude();
    expect(auth.saveProfile).not.toHaveBeenCalled();

    await searchByName();
    await conclude();
    await waitFor(() => expect(auth.saveProfile).toHaveBeenCalledOnce());
    expect(sentBody(fetchMock, 1)).toMatchObject({
      apartment_public_id: villageVilaVerdeMatch.public_id,
    });
  });
});
