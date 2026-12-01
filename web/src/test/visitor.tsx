import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import App from "../App";
import type { LinkStatus, ProfileRead } from "../api/profiles";
import type { AuthContextValue } from "../auth/AuthContext";
import { AuthProvider } from "../auth/AuthProvider";
import { feijao } from "./catalog";
import { pageOf } from "./farmers";
import { anaAsBuyer, fakeAuth, jsonResponse, renderWithAuth } from "./helpers";
import { interestsResponse } from "./interests";
import { emptyReviews, sampleProduct } from "./productDetail";
import { Address } from "./RouterProbe";

// as rotas que a API abre para quem não entrou
const OPEN_ROUTES = [
  /^\/api\/products(\?|$)/,
  /^\/api\/products\/(?!me$)[^/?]+$/,
  /^\/api\/farmers\/(?!me\/)[^/]+\/reviews/,
];

export interface VisitorAnswers {
  catalog?: Response[];
  product?: unknown;
  reviews?: unknown;
}

function isOpen(url: string): boolean {
  return OPEN_ROUTES.some((route) => route.test(url));
}

// o visitante só fala com as rotas abertas, as outras respondem 401
function visitorFetch(answers: VisitorAnswers = {}) {
  const catalog = [...(answers.catalog ?? [])];
  return vi.fn<typeof fetch>(async (input) => {
    const url = String(input);
    if (!isOpen(url)) return jsonResponse({ detail: "Não autenticado" }, 401);
    if (url.includes("/reviews")) return jsonResponse(answers.reviews ?? emptyReviews);
    if (url.startsWith("/api/products?")) return catalog.shift() ?? pageOf([feijao]);
    return jsonResponse(answers.product ?? sampleProduct);
  });
}

export function stubVisitorApi(answers: VisitorAnswers = {}) {
  const fetchMock = visitorFetch(answers);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

export function closedCalls(fetchMock: ReturnType<typeof stubVisitorApi>): string[] {
  return fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => !isOpen(url));
}

export function renderVisitorApp(
  url = "/",
  answers: VisitorAnswers = {},
  auth: AuthContextValue = fakeAuth(),
) {
  const fetchMock = stubVisitorApi(answers);
  const view = renderWithAuth(
    <>
      <App />
      <Address />
    </>,
    auth,
    url,
  );
  return Object.assign(view, { fetchMock, auth });
}

export function openAsResident(url: string, status: LinkStatus) {
  return renderVisitorApp(url, {}, fakeAuth({ user: anaAsBuyer(status) }));
}

export function withinHeader() {
  return within(screen.getByRole("banner"));
}

// o perfil vem pendente na primeira leitura e aprovado nas outras
export function stubApproval({ held = false } = {}) {
  const visitorApi = stubVisitorApi();
  let approve!: () => void;
  const approved = new Promise<void>((resolve) => {
    approve = resolve;
  });
  if (!held) approve();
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
  const profileReads = () => fetchMock.mock.calls.filter(([url]) => url === "/api/profiles/me");
  return { approve, profileReads };
}

// o AuthProvider lê o perfil da API, como no navegador
export function renderAppInSession(url: string) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[url]}>
        <App />
        <Address />
      </MemoryRouter>
    </AuthProvider>,
  );
}

// a sessão abre e fecha pelo AuthProvider, como no navegador
export function renderSessionApp(url: string, initialUser: ProfileRead | null) {
  let user = initialUser;
  const visitorApi = visitorFetch();
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (input, init) => {
      const path = String(input);
      if (path === "/api/auth/logout") {
        user = null;
        return jsonResponse({ message: "Logout realizado com sucesso" });
      }
      if (path === "/api/profiles/me" && user) return jsonResponse(user);
      return visitorApi(input, init);
    }),
  );
  renderAppInSession(url);
}
