import { SearchIcon } from "lucide-react";
import type { SubmitEvent } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { MAX_SEARCH_TERM } from "../api/pagination";
import { useSyncedValue } from "../hooks/useSyncedValue";
import { JOINED_BUTTON_CLASSES, JOINED_INPUT_CLASSES } from "./joinedFieldClasses";

export function ProductSearch({ className = "" }: Readonly<{ className?: string }>) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const onCatalog = pathname === "/";
  const [term, setTerm] = useSyncedValue(onCatalog ? (params.get("q") ?? "") : "");

  function search(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    // no catálogo a busca nova mantém a ordem e os filtros escolhidos
    const next = new URLSearchParams(onCatalog ? params : undefined);
    next.delete("q");
    if (term.trim()) next.set("q", term.trim());
    const query = next.toString();
    void navigate({ pathname: "/", search: query ? `?${query}` : "" });
  }

  return (
    <form role="search" aria-label="Produtos" onSubmit={search} className={`flex ${className}`}>
      <input
        type="search"
        value={term}
        onChange={(event) => setTerm(event.target.value)}
        aria-label="Buscar produto"
        placeholder="Buscar produto"
        maxLength={MAX_SEARCH_TERM}
        enterKeyHint="search"
        className={JOINED_INPUT_CLASSES}
      />
      <button type="submit" aria-label="Buscar" className={JOINED_BUTTON_CLASSES}>
        <SearchIcon aria-hidden="true" className="size-6" />
      </button>
    </form>
  );
}
