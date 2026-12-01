import { useLayoutEffect, useRef, useState, type RefObject } from "react";

// se o elemento está na linha do título, medido enquanto aparece
export function useSameLine<E extends HTMLElement>(
  title: RefObject<HTMLElement | null>,
  shown: boolean,
) {
  const ref = useRef<E>(null);
  const [sameLine, setSameLine] = useState(false);
  // desligado no próprio commit, o observador não mede o elemento escondido
  useLayoutEffect(() => {
    const element = ref.current;
    const heading = title.current;
    const row = heading?.parentElement;
    // o jsdom não tem ResizeObserver, e sem ele a resposta fica falsa
    if (!shown || !element || !heading || !row || typeof ResizeObserver !== "function") return;
    // a caixa dos dois muda de altura quando o elemento desce ou sobe
    const observer = new ResizeObserver(() => {
      setSameLine(element.getBoundingClientRect().top < heading.getBoundingClientRect().bottom);
    });
    observer.observe(row);
    return () => observer.disconnect();
  }, [shown, title]);
  return [ref, sameLine] as const;
}
