import { useEffect, useState } from "react";
import { errorMessage } from "../api/client";
import { listAllReviewables, type Reviewable } from "../api/reviews";

interface Loaded {
  reviewables: Reviewable[];
  loaded: boolean;
  error: string;
}

// desligado não pede nada, para quem a API fecha a rota
export function useReviewables(enabled = true) {
  const [state, setState] = useState<Loaded>({ reviewables: [], loaded: false, error: "" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let outdated = false;
    // todas as páginas, para cada compra na tela achar a sua entrega
    listAllReviewables()
      .then((reviewables) => {
        if (!outdated) setState({ reviewables, loaded: true, error: "" });
      })
      .catch((loadError: unknown) => {
        if (!outdated) setState((current) => ({ ...current, error: errorMessage(loadError) }));
      });
    return () => {
      outdated = true;
    };
  }, [enabled, attempt]);

  return {
    ...state,
    // a lista de agora fica na tela até a resposta chegar
    reload: () => setAttempt((current) => current + 1),
  };
}

export type Reviewables = ReturnType<typeof useReviewables>;
