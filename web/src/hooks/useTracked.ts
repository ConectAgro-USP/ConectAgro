import { useState } from "react";

// o valor acompanhado, a página de onde veio e se mudou durante a carga
interface Tracked<T> {
  from: object;
  value: T;
  loading: boolean;
  adjustedWhileLoading: boolean;
  scope: unknown;
}

type Adjust<T> = (change: (value: T) => T) => void;

// a página traz o valor da API, menos depois de uma escrita durante a carga
export function useTracked<T>(
  received: object | null,
  latest: T | undefined,
  loading = false,
  // o valor de uma busca não passa para a página de outra
  scope: unknown = null,
): [T | null, Adjust<T>] {
  const [tracked, setTracked] = useState<Tracked<T> | null>(null);
  if (received !== null && latest !== undefined && received !== tracked?.from) {
    // a API pode ou não ter contado a escrita, e o acompanhado já a conta
    const keep = tracked?.adjustedWhileLoading && tracked.scope === scope;
    const value = keep ? tracked.value : latest;
    setTracked({ from: received, value, loading, adjustedWhileLoading: false, scope });
  } else if (tracked !== null && tracked.loading !== loading) {
    setTracked({ ...tracked, loading, adjustedWhileLoading: false });
  }

  function adjust(change: (value: T) => T) {
    setTracked(
      (current) =>
        current && {
          ...current,
          value: change(current.value),
          adjustedWhileLoading: current.adjustedWhileLoading || current.loading,
        },
    );
  }

  return [tracked?.value ?? null, adjust];
}
