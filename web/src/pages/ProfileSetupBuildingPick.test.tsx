import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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

const CREATED = jsonResponse({ ...ana, profile_type: "buyer" }, 201);

async function pickBauruByName() {
  await typeInto("Nome do prédio", "Vila");
  const bauru = await screen.findByRole("radio", { name: /^Edifício Bauru/ }, NAME_SEARCH_WAIT);
  await userEvent.click(bauru);
}

describe("building picked in a longer list, then a single building on screen", () => {
  it("sends the building on screen after the query changes", async () => {
    const fetchMock = stubFetch(
      jsonResponse([villageVilaVerdeMatch, edificioBauru]),
      jsonResponse([villageVilaVerdeMatch]),
      CREATED,
    );
    const auth = await openBuyerForm();
    await pickBauruByName();

    await typeInto("Nome do prédio", " Verde");
    await screen.findByText("CEP 09450-000", {}, NAME_SEARCH_WAIT);
    expect(screen.queryByText("Edifício Bauru")).not.toBeInTheDocument();
    await conclude();

    await waitFor(() => expect(auth.saveProfile).toHaveBeenCalledOnce());
    expect(sentBody(fetchMock, 2)).toMatchObject({
      apartment_public_id: villageVilaVerdeMatch.public_id,
    });
  });

  it("sends the building on screen after going back to the other mode", async () => {
    const fetchMock = stubFetch(
      jsonResponse([villageVilaVerdeMatch]),
      jsonResponse([villageVilaVerdeMatch, edificioBauru]),
      CREATED,
    );
    const auth = await openBuyerForm();
    await searchByCnpj();
    await typeInto("CNPJ do Prédio", "50.673.649/0001-44");
    await screen.findByText("Cond. Village Vila Verde");
    await searchByName();
    await pickBauruByName();

    await searchByCnpj();
    expect(screen.queryByText("Edifício Bauru")).not.toBeInTheDocument();
    await conclude();

    await waitFor(() => expect(auth.saveProfile).toHaveBeenCalledOnce());
    expect(sentBody(fetchMock, 2)).toMatchObject({
      apartment_public_id: villageVilaVerdeMatch.public_id,
    });
  });

  it("announces the only building found to screen readers", async () => {
    stubFetch(jsonResponse([villageVilaVerdeMatch, edificioBauru]), jsonResponse([edificioBauru]));
    await openBuyerForm();

    await typeInto("Nome do prédio", "Edif");
    await screen.findByRole("radio", { name: /^Edifício Bauru/ }, NAME_SEARCH_WAIT);
    expect(screen.queryByText(/^Prédio encontrado/)).not.toBeInTheDocument();
    await typeInto("Nome do prédio", "ício Bauru");

    const found = "Prédio encontrado: Edifício Bauru";
    expect(await screen.findByText(found, {}, NAME_SEARCH_WAIT)).toHaveRole("status");
  });
});
