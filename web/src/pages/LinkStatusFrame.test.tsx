import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";
import type { LinkStatus } from "../api/profiles";
import { address } from "../test/address";
import {
  anaAsBuyer,
  fakeAuth,
  jsonResponse,
  renderWithAuth,
  stubSilentApi,
  villageVilaVerdeMatch,
} from "../test/helpers";
import { interestsResponse } from "../test/interests";
import { renderAppInSession, stubVisitorApi, withinHeader } from "../test/visitor";

const WAITING = "Aguardando aprovação";
const MENU = { name: "Menu principal" };

// a primeira leitura do perfil vem pendente, a segunda espera a aprovação
function stubHeldApproval() {
  const visitorApi = stubVisitorApi();
  let approve!: () => void;
  const approved = new Promise<void>((resolve) => {
    approve = resolve;
  });
  let reads = 0;
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input);
    if (url === "/api/profiles/me") {
      reads += 1;
      if (reads === 1) return jsonResponse(anaAsBuyer("PENDENTE"));
      await approved;
      return jsonResponse(anaAsBuyer("APROVADO"));
    }
    if (url.startsWith("/api/interests/me")) return interestsResponse([]);
    return visitorApi(input, init);
  });
  vi.stubGlobal("fetch", fetchMock);
  return approve;
}

// o servidor guarda o vínculo, e o pedido novo o deixa pendente
function stubLinkRequest() {
  const visitorApi = stubVisitorApi();
  let status: LinkStatus = "RECUSADO";
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input);
    if (url === "/api/profiles/me") {
      if (init?.method === "PATCH") status = "PENDENTE";
      return jsonResponse(anaAsBuyer(status));
    }
    if (url.startsWith("/api/apartments?")) return jsonResponse([villageVilaVerdeMatch]);
    return visitorApi(input, init);
  });
  vi.stubGlobal("fetch", fetchMock);
}

describe("frame follows the link status at the same address", () => {
  it("pending resident gets the app header once the manager approves", async () => {
    const approve = stubHeldApproval();
    renderAppInSession("/interesses");
    expect(await screen.findByRole("heading", { level: 1, name: WAITING })).toBeVisible();
    expect(screen.queryByRole("banner")).not.toBeInTheDocument();

    approve();

    expect(await screen.findByRole("heading", { level: 1, name: "Meus interesses" })).toBeVisible();
    expect(withinHeader().getByRole("navigation", MENU)).toBeInTheDocument();
    expect(address()).toBe("/interesses");
  });

  it("refused resident asks again and waits without the app header", async () => {
    stubLinkRequest();
    renderAppInSession("/interesses");
    const refused = await screen.findByRole("heading", { level: 1, name: "Vínculo recusado" });
    expect(refused).toBeVisible();
    expect(withinHeader().getByRole("navigation", MENU)).toBeInTheDocument();

    await userEvent.click(await screen.findByLabelText("Este é o seu condomínio?"));
    await userEvent.click(screen.getByRole("button", { name: "Pedir vínculo" }));

    expect(await screen.findByRole("heading", { level: 1, name: WAITING })).toBeVisible();
    expect(screen.queryByRole("banner")).not.toBeInTheDocument();
    expect(address()).toBe("/interesses");
  });

  it.each(["/interesses", "/agricultores", "/avaliar"])(
    "approved resident keeps the app header at %s",
    (url) => {
      stubSilentApi();
      renderWithAuth(<App />, fakeAuth({ user: anaAsBuyer("APROVADO") }), url);

      expect(withinHeader().getByRole("navigation", MENU)).toBeInTheDocument();
    },
  );
});
