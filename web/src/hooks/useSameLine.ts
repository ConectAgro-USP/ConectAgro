import { useLayoutEffect, useRef, useState } from "react";

// se o elemento está na mesma linha do anterior, medido enquanto aparece
export function useSameLine<E extends HTMLElement>(shown: boolean) {
  const ref = useRef<E>(null);
  const [sameLine, setSameLine] = useState(false);
  // desligado no próprio commit, o observador não mede o elemento escondido
  useLayoutEffect(() => {
    const element = ref.current;
    const before = element?.previousElementSibling;
    const row = element?.parentElement;
    // o jsdom não tem ResizeObserver, e sem ele a resposta fica falsa
    if (!shown || !element || !before || !row || typeof ResizeObserver !== "function") return;
    // a caixa dos dois muda de altura quando o elemento desce ou sobe
    const observer = new ResizeObserver(() => {
      setSameLine(element.getBoundingClientRect().top < before.getBoundingClientRect().bottom);
    });
    observer.observe(row);
    return () => observer.disconnect();
  }, [shown]);
  return [ref, sameLine] as const;
}
