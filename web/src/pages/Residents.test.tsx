import { screen, waitFor, within } from "@testing-library/react";
import type { Resident } from "../api/residents";
import { fakeApi, held, type Reply } from "../test/fakeApi";
import {
  anaAsManager,
  findCard,
  jsonResponse,
  pageResponse,
  press,
  SERVER_ERROR,
} from "../test/helpers";
import { renderPage } from "../test/render";
import { bia, caio, dora, edu, tita } from "../test/residents";
import { Residents } from "./Residents";

const LIST = "GET /api/apartments/me/buyers";
const APPROVE = "POST /api/apartments/me/buyers/morador-1/approve";
const REJECT = "POST /api/apartments/me/buyers/morador-1/reject";
const APPROVE_BIA = "POST /api/apartments/me/buyers/morador-2/approve";
const MORE = { name: "Mostrar mais moradores" };

function renderResidents(list: Reply | Reply[], more: Record<string, Reply> = {}) {
  const api = fakeApi({ [LIST]: list, ...more });
  const page = renderPage(<Residents />, { profile: anaAsManager, url: "/moradores" });
  return { api, ...page };
}

// uma de duas páginas, com a contagem de todas
function onPage(page: number, ...residents: Resident[]) {
  return pageResponse(residents, { page, total_pages: 2, total: 2 });
}

function answered(resident: Resident, linkStatus: Resident["link_status"]) {
  return jsonResponse({ ...resident, link_status: linkStatus });
}

describe("Residents", () => {
  it("approves a request", async () => {
    const answer = held();
    const late = held();
    // a página 2 lida antes da resposta ainda conta o pedido de Tita
    const three = { total_pages: 2, total: 3 };
    const { api, user } = renderResidents(
      [pageResponse([tita, bia], three), late.reply],
      { [APPROVE]: answer.reply },
    );
    const card = await findCard("Tita Russell");
    expect(screen.getByText("3 pedidos esperando sua resposta")).toBeVisible();

    await press(card, "Aprovar");
    await user.click(screen.getByRole("button", MORE));
    await answer.release(answered(tita, "APROVADO"));

    const message = "Aprovado, Tita Russell já pode usar o ConectAgro";
    expect(await within(card).findByText(message)).toBeVisible();
    expect(screen.getByText("2 pedidos esperando sua resposta")).toBeVisible();
    expect(api.to(APPROVE)).toHaveLength(1);
    await late.release(pageResponse([dora], { ...three, page: 2 }));
    expect(await screen.findByRole("heading", { name: "Dora Prado" })).toBeVisible();
    expect(screen.getByText("2 pedidos esperando sua resposta")).toBeVisible();
    expect(api.to(LIST).map((sent) => sent.query.get("page"))).toEqual(["1", "2"]);
  });

  it("rejects a request after the confirmation", async () => {
    const answer = jsonResponse({ ...tita, link_status: "RECUSADO" });
    const { api } = renderResidents(pageResponse([tita, bia]), { [REJECT]: answer });
    const card = await findCard("Tita Russell");

    await press(card, "Recusar");

    expect(within(card).getByText("Recusar o pedido de Tita Russell?")).toBeVisible();
    expect(api.to(LIST)).toHaveLength(1);
    expect(api.to(REJECT)).toHaveLength(0);
    await press(card, "Recusar pedido");

    const message = "Recusado, Tita Russell não pode usar o ConectAgro";
    expect(await within(card).findByText(message)).toBeVisible();
    expect(api.to(REJECT)).toHaveLength(1);
  });

  it("reloads the list when the answer fails", async () => {
    const gone = jsonResponse({ detail: "Morador não encontrado" }, 404);
    const broken = jsonResponse({ detail: SERVER_ERROR }, 500);
    const { api, user } = renderResidents(
      [onPage(1, tita, bia), broken, onPage(1, dora), onPage(2, edu)],
      { [APPROVE_BIA]: answered(bia, "APROVADO"), [APPROVE]: gone },
    );
    await press(await findCard("Bia Lima"), "Aprovar");
    await screen.findByText("Aprovado, Bia Lima já pode usar o ConectAgro");
    await user.click(screen.getByRole("button", MORE));
    expect(await screen.findByRole("alert")).toHaveTextContent(SERVER_ERROR);

    await press(await findCard("Tita Russell"), "Aprovar");

    // a lista relida cala o aviso dela, e a página seguinte é a 2
    expect(await screen.findByText("Morador não encontrado")).toBeVisible();
    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(1));
    expect(screen.getByRole("heading", { name: "Dora Prado" })).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("Morador não encontrado");
    await user.click(screen.getByRole("button", MORE));
    expect(await screen.findByRole("heading", { name: "Edu Ramos" })).toBeVisible();
    expect(api.to(LIST).map((sent) => sent.query.get("page"))).toEqual(["1", "1", "1", "2"]);
  });

  it("shows the approved residents", async () => {
    const [answer, pending, approved] = [held(), held(), held()];
    const { api, user } = renderResidents(
      [
        onPage(1, tita),
        pending.reply,
        approved.reply,
        onPage(2, { ...tita, link_status: "APROVADO" }),
      ],
      { [APPROVE]: answer.reply },
    );
    await press(await findCard("Tita Russell"), "Aprovar");
    // a resposta chega com a página 2 dos pedidos a caminho
    await user.click(screen.getByRole("button", MORE));
    await answer.release(answered(tita, "APROVADO"));
    await screen.findByText("Aprovado, Tita Russell já pode usar o ConectAgro");

    await user.click(screen.getByRole("button", { name: "Aprovados" }));

    // a outra situação sai da tela na hora, e o mesmo botão não pede de novo
    expect(screen.queryByRole("heading", { name: "Tita Russell" })).not.toBeInTheDocument();
    expect(screen.getByText("Carregando...")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Aprovados" }));
    await approved.release(onPage(1, caio));
    // a contagem dos pedidos não passa para a primeira página dos aprovados
    expect(screen.getByText("2 moradores aprovados")).toBeVisible();
    await user.click(await screen.findByRole("button", MORE));
    expect(await screen.findByRole("heading", { name: "Tita Russell" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Caio Nogueira" })).toBeVisible();
    expect(screen.getByText("2 moradores aprovados")).toBeVisible();
    expect(api.to(LIST).map((sent) => Object.fromEntries(sent.query))).toEqual([
      { page: "1", status: "PENDENTE" },
      { page: "2", status: "PENDENTE" },
      { page: "1", status: "APROVADO" },
      { page: "2", status: "APROVADO" },
    ]);
  });
});
