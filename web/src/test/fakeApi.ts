import { act } from "@testing-library/react";
import { jsonResponse } from "./helpers";

export interface SentRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  body: unknown;
  headers: Headers;
  credentials: RequestCredentials | undefined;
}

export type Reply = Response | ((sent: SentRequest) => Response | Promise<Response>);

export interface FakeApi {
  readonly sent: SentRequest[];
  to(route: string): SentRequest[];
}

export interface Held {
  reply: Reply;
  release(response: Response): Promise<void>;
}

// os pedidos sem rota, que o setup cobra ao fim de cada teste
const unanswered: SentRequest[] = [];

function decoded(body: unknown): unknown {
  if (typeof body !== "string") return body;
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
}

function routeOf(sent: SentRequest): string {
  return `${sent.method} ${sent.path}`;
}

export function noContent(): Response {
  return new Response(null, { status: 204 });
}

export function offline(): Reply {
  return () => Promise.reject(new TypeError("Failed to fetch"));
}

export function held(): Held {
  let answer!: (response: Response) => void;
  const waiting = new Promise<Response>((resolve) => {
    answer = resolve;
  });
  return {
    reply: () => waiting,
    release: (response) =>
      act(async () => {
        answer(response);
        await waiting;
      }),
  };
}

export function unansweredRequests(): SentRequest[] {
  return unanswered.splice(0);
}

export function fakeApi(routes: Record<string, Reply | Reply[]>): FakeApi {
  const sent: SentRequest[] = [];
  const answered = new Map<string, number>();

  function replyTo(request: SentRequest): Reply | undefined {
    const route: Reply | Reply[] | undefined = routes[routeOf(request)];
    if (!Array.isArray(route)) return route;
    const turn = answered.get(routeOf(request)) ?? 0;
    answered.set(routeOf(request), turn + 1);
    return route[Math.min(turn, route.length - 1)];
  }

  async function answer(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const asked = input instanceof Request ? input : undefined;
    const url = new URL(input instanceof Request ? input.url : input, "http://localhost");
    const method = init?.method ?? asked?.method ?? "GET";
    const request: SentRequest = {
      method: method.toUpperCase(),
      path: url.pathname,
      query: url.searchParams,
      body: decoded(init?.body ?? undefined),
      headers: new Headers(init?.headers ?? asked?.headers),
      credentials: init?.credentials ?? asked?.credentials,
    };
    sent.push(request);
    if (request.body === undefined && asked?.body) {
      request.body = decoded(await asked.clone().text());
    }
    const reply = replyTo(request);
    if (reply === undefined) {
      unanswered.push(request);
      const target = `${request.method} ${url.pathname}${url.search}`;
      return jsonResponse({ detail: `Sem resposta no teste para ${target}` }, 501);
    }
    const response = typeof reply === "function" ? await reply(request) : reply;
    return response.clone();
  }

  vi.stubGlobal("fetch", vi.fn<typeof fetch>(answer));
  return { sent, to: (route) => sent.filter((request) => routeOf(request) === route) };
}
