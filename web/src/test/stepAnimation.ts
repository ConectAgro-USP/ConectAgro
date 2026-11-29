import { fireEvent, screen } from "@testing-library/react";

// um navegador sem "reduzir movimento"
export function allowMotion() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    media: query,
    matches: query.includes("no-preference"),
  }));
}

// o fim da animação sobe do conteúdo até o invólucro do passo
export function endStepAnimation() {
  fireEvent.animationEnd(screen.getByRole("heading", { level: 1 }).parentElement!);
}
