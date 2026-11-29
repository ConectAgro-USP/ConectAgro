import { fireEvent, screen } from "@testing-library/react";

// responde às consultas de movimento como um navegador, com ou sem reduzir
export function allowMotion(allowed = true) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    media: query,
    matches: query.includes("no-preference") ? allowed : !allowed,
  }));
}

// o fim da animação sobe do conteúdo até o invólucro do passo
export function endStepAnimation() {
  fireEvent.animationEnd(screen.getByRole("heading", { level: 1 }).parentElement!);
}
