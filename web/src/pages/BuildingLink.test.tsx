import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ApiError } from "../api/client";
import type { ApartmentMatch } from "../api/profiles";
import {
  anaAsBuyer,
  fakeAuth,
  jsonResponse,
  renderWithAuth,
  savedUser,
  sentBody,
  stubFetch,
  villageVilaVerde,
  villageVilaVerdeMatch,
} from "../test/helpers";
import { PendingLink, RejectedLink } from "./BuildingLink";

const bauru: ApartmentMatch = {
  ...villageVilaVerdeMatch,
  public_id: "0b9f8d2a-1c3e-4f5a-9b7c-6d5e4f3a2b1c",
  building_name: "Edifício Bauru",
  building_cnpj: "60701190000104",
  manager_short_name: "Bruno C.",
};

describe("PendingLink", () => {
  it("shows the building and reloads the session on open", () => {
    const auth = fakeAuth({ user: anaAsBuyer("PENDENTE") });
    renderWithAuth(<PendingLink />, auth);

    expect(screen.getByRole("heading", { name: "Aguardando aprovação" })).toBeInTheDocument();
    expect(screen.getByText("Cond. Village Vila Verde")).toBeInTheDocument();
    expect(auth.refreshUser).toHaveBeenCalledOnce();
  });

  it("keeps the wait when the session could not be reloaded", async () => {
    const failure = new ApiError(503, "Tente mais tarde");
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const refreshUser = vi.fn().mockRejectedValue(failure);
    renderWithAuth(<PendingLink />, fakeAuth({ user: anaAsBuyer("PENDENTE"), refreshUser }));

    await waitFor(() => expect(logged).toHaveBeenCalledWith(failure));
    expect(screen.getByRole("heading", { name: "Aguardando aprovação" })).toBeInTheDocument();
  });
});

describe("RejectedLink", () => {
  it("asks for the same building again with the previous data", async () => {
    const pending = anaAsBuyer("PENDENTE");
    const fetchMock = stubFetch(jsonResponse([villageVilaVerdeMatch]), jsonResponse(pending));
    const auth = fakeAuth({ user: anaAsBuyer("RECUSADO") });
    renderWithAuth(<RejectedLink />, auth);

    expect(screen.getByLabelText("CNPJ do Prédio")).toHaveValue("50673649000144");
    expect(screen.getByLabelText("Bloco (opcional)")).toHaveValue("B");
    expect(screen.getByLabelText("Apartamento")).toHaveValue("42");
    await screen.findByText("Cond. Village Vila Verde");
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Pedir vínculo" }));

    await waitFor(() => expect(auth.saveProfile).toHaveBeenCalledOnce());
    await expect(savedUser(auth)).resolves.toEqual(pending);
    expect(fetchMock.mock.calls[1][0]).toBe("/api/profiles/me");
    expect(fetchMock.mock.calls[1][1]?.method).toBe("PATCH");
    expect(sentBody(fetchMock, 1)).toEqual({
      apartment_public_id: villageVilaVerde.public_id,
      block: "B",
      unit: "42",
    });
  });

  it("asks for another building", async () => {
    const fetchMock = stubFetch(
      jsonResponse([villageVilaVerdeMatch]),
      jsonResponse([bauru]),
      jsonResponse(anaAsBuyer("PENDENTE")),
    );
    renderWithAuth(<RejectedLink />, fakeAuth({ user: anaAsBuyer("RECUSADO") }));
    await screen.findByText("Cond. Village Vila Verde");
    const cnpj = screen.getByLabelText("CNPJ do Prédio");
    const unit = screen.getByLabelText("Apartamento");

    await userEvent.clear(cnpj);
    await userEvent.clear(screen.getByLabelText("Bloco (opcional)"));
    await userEvent.clear(unit);
    await userEvent.type(unit, "101");
    await userEvent.type(cnpj, "60.701.190/0001-04");
    await screen.findByText("Edifício Bauru");
    await userEvent.click(screen.getByRole("button", { name: "Pedir vínculo" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    expect(sentBody(fetchMock, 2)).toEqual({
      apartment_public_id: bauru.public_id,
      block: null,
      unit: "101",
    });
  });

  it("needs a registered building to ask again", async () => {
    const fetchMock = stubFetch(jsonResponse([]));
    renderWithAuth(<RejectedLink />, fakeAuth({ user: anaAsBuyer("RECUSADO") }));
    await screen.findByText(/Nenhum prédio cadastrado com este CNPJ/);

    await userEvent.click(screen.getByRole("button", { name: "Pedir vínculo" }));

    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("keeps the buttons disabled while the new request is sent", async () => {
    const fetchMock = stubFetch(jsonResponse([villageVilaVerdeMatch]));
    fetchMock.mockReturnValueOnce(new Promise<Response>(() => {}));
    renderWithAuth(<RejectedLink />, fakeAuth({ user: anaAsBuyer("RECUSADO") }));

    await screen.findByText("Cond. Village Vila Verde");
    await userEvent.click(screen.getByRole("button", { name: "Pedir vínculo" }));

    expect(screen.getByRole("button", { name: "Pedir vínculo" })).toBeDisabled();
  });

  it("asks again only from the button, never from Enter in the search", async () => {
    stubFetch(jsonResponse([villageVilaVerdeMatch]), jsonResponse(anaAsBuyer("PENDENTE")));
    const auth = fakeAuth({ user: anaAsBuyer("RECUSADO") });
    renderWithAuth(<RejectedLink />, auth);
    await screen.findByText("Cond. Village Vila Verde");

    await userEvent.type(screen.getByLabelText("CNPJ do Prédio"), "{Enter}");
    expect(auth.saveProfile).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Pedir vínculo" }));

    await waitFor(() => expect(auth.saveProfile).toHaveBeenCalledOnce());
  });

  it("offers the way back home in place of the logout", async () => {
    stubFetch(jsonResponse([villageVilaVerdeMatch]));
    renderWithAuth(<RejectedLink />, fakeAuth({ user: anaAsBuyer("RECUSADO") }));

    const home = screen.getByRole("link", { name: "Voltar à página principal" });
    expect(home).toHaveAttribute("href", "/");
    expect(screen.queryByRole("button", { name: "Sair" })).not.toBeInTheDocument();
    expect(await screen.findByText("Cond. Village Vila Verde")).toBeInTheDocument();
  });
});
