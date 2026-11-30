import { screen } from "@testing-library/react";
import type { ProfileRead } from "../api/profiles";
import { feijao } from "../test/catalog";
import { fakeApi, held } from "../test/fakeApi";
import {
  anaAsBuyer,
  anaAsFarmer,
  jsonResponse,
  pageResponse,
  SERVER_ERROR,
} from "../test/helpers";
import { renderApp } from "../test/render";

const ME = "GET /api/profiles/me";
const LIST = "GET /api/products/me";
const RETRY = { name: "Tentar de novo" };
const ONLY_FARMERS = "Acesso permitido apenas para agricultores";
// o formulário do perfil só envia com o celular preenchido
const resident: ProfileRead = { ...anaAsBuyer("APROVADO"), cellphone: "11940028922" };

const rows = [
  {
    label: "401 leaves a visitor",
    status: 401,
    shown: () => screen.findByRole("heading", { name: "Entrar" }),
    logged: 0,
  },
  {
    label: "500 shows a session error",
    status: 500,
    shown: () => screen.findByText("Erro ao verificar sua sessão. Recarregue a página."),
    logged: 1,
  },
];

describe("AuthProvider", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(rows)("reads the session at the start ($label)", async (row) => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    fakeApi({ [ME]: jsonResponse({ detail: "Erro" }, row.status) });

    renderApp("/perfil");

    expect(await row.shown()).toBeInTheDocument();
    expect(consoleError).toHaveBeenCalledTimes(row.logged);
  });

  it("ignores a save that answers after the logout", async () => {
    const saving = held();
    const api = fakeApi({
      [ME]: jsonResponse(resident),
      "PATCH /api/profiles/me": saving.reply,
      "POST /api/auth/logout": jsonResponse({ message: "Logout realizado" }),
      "GET /api/products": pageResponse([feijao]),
    });
    const { user } = renderApp("/perfil");
    await user.click(await screen.findByRole("button", { name: "Salvar" }));
    await user.click(screen.getByRole("button", { name: "Sair" }));
    await screen.findByRole("link", { name: "Ver produto Feijão carioca" });

    await saving.release(jsonResponse(resident));

    expect(screen.getByRole("link", { name: "Entrar" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sair" })).not.toBeInTheDocument();
    expect(api.to("PATCH /api/profiles/me")).toHaveLength(1);
    expect(api.to("POST /api/auth/logout")).toHaveLength(1);
  });

  it("reads the session again only when the access is lost", async () => {
    const expired = jsonResponse({ detail: "Sessão inválida ou expirada" }, 401);
    const forbidden = held();
    const api = fakeApi({
      [ME]: [jsonResponse(anaAsFarmer), jsonResponse(anaAsFarmer), expired],
      [LIST]: [jsonResponse({ detail: SERVER_ERROR }, 500), forbidden.reply, expired],
    });
    const { user } = renderApp("/meus-produtos");
    await screen.findByText(SERVER_ERROR);
    expect(screen.queryByText("Carregando...")).not.toBeInTheDocument();
    expect(api.to(ME)).toHaveLength(1);
    await user.click(screen.getByRole("button", RETRY));
    // o aviso antigo sai assim que a página é pedida de novo
    expect(screen.queryByText(SERVER_ERROR)).not.toBeInTheDocument();
    await forbidden.release(jsonResponse({ detail: ONLY_FARMERS }, 403));
    await screen.findByText(ONLY_FARMERS);
    expect(api.to(ME)).toHaveLength(2);

    await user.click(screen.getByRole("button", RETRY));

    expect(await screen.findByRole("heading", { name: "Entrar" })).toBeInTheDocument();
    expect(api.to(ME)).toHaveLength(3);
    expect(api.to(LIST).map((sent) => Object.fromEntries(sent.query))).toEqual([
      { page: "1" },
      { page: "1" },
      { page: "1" },
    ]);
  });
});
