import { cleanup, configure } from "@testing-library/react";
import { fakeApi, unansweredRequests } from "./fakeApi";

// a máquina cheia atrasa a digitação e as esperas
configure({ asyncUtilTimeout: 5000 });

beforeEach(() => {
  // sem rota declarada, todo pedido fica sem resposta e o teste falha
  fakeApi({});
});

afterEach(() => {
  // desmonta antes, porque o desmonte também mexe no armazenamento
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  const unanswered = unansweredRequests();
  if (unanswered.length > 0) {
    const list = unanswered.map((request) => `${request.method} ${request.path}`);
    throw new Error(`Pedidos sem resposta declarada no teste: ${list.join(", ")}`);
  }
});
