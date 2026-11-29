import { render, type RenderResult } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router";
import type { ProfileRead } from "../api/profiles";
import App from "../App";
import { AuthContext, type AuthContextValue } from "../auth/AuthContext";
import { AuthProvider } from "../auth/AuthProvider";
import { fakeAuth } from "./helpers";
import { Address } from "./RouterProbe";

export interface PageOptions {
  profile?: ProfileRead | null;
  url?: string;
  path?: string;
  auth?: Partial<AuthContextValue>;
}

export type RenderedPage = RenderResult & { auth: AuthContextValue; user: UserEvent };

// a página dentro do wrapper, para o rerender manter as rotas
export function renderPage(page: ReactNode, options: PageOptions = {}): RenderedPage {
  const { profile = null, url = "/", path = "*", auth = {} } = options;
  const value = fakeAuth({ user: profile, ...auth });

  function Wrapper({ children }: Readonly<{ children: ReactNode }>) {
    return (
      <AuthContext.Provider value={value}>
        <MemoryRouter initialEntries={[url]}>
          <Routes>
            <Route path={path} element={children} />
            {path !== "*" && <Route path="*" element={null} />}
          </Routes>
          <Address />
        </MemoryRouter>
      </AuthContext.Provider>
    );
  }

  const view: RenderResult = render(page, { wrapper: Wrapper });
  return { ...view, auth: value, user: userEvent.setup() };
}

// o aplicativo inteiro, com a sessão lida de GET /api/profiles/me
export function renderApp(url = "/"): RenderResult & { user: UserEvent } {
  const view: RenderResult = render(
    <AuthProvider>
      <MemoryRouter initialEntries={[url]}>
        <App />
        <Address />
      </MemoryRouter>
    </AuthProvider>,
  );
  return { ...view, user: userEvent.setup() };
}
