import { useRef } from "react";
import { LIST_TITLE } from "../../components/filterColumn";
import { PAGE_TITLE_CLASSES } from "../../components/PageTitle";
import { formatCount } from "../../format";
import { useSameLine } from "../../hooks/useSameLine";

const COUNT_CLASSES = "text-lg text-stone-700";

// sem largura, a contagem escondida não desce sob um título mais longo
function countClasses(stale: boolean, besideTitle: boolean): string {
  if (!stale) return COUNT_CLASSES;
  if (!besideTitle) return `invisible ${COUNT_CLASSES}`;
  return `invisible w-0 overflow-hidden whitespace-nowrap ${COUNT_CLASSES}`;
}

interface CatalogTitleProps {
  q: string;
  total: number | null;
  // a contagem é de outra busca, escondida no lugar até a nova chegar
  stale: boolean;
  building: string | null;
}

export function CatalogTitle({ q, total, stale, building }: Readonly<CatalogTitleProps>) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [countRef, besideTitle] = useSameLine<HTMLParagraphElement>(titleRef, !stale);

  return (
    <div className={LIST_TITLE}>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 ref={titleRef} className={`wrap-anywhere ${PAGE_TITLE_CLASSES}`}>
          {q ? `Resultados para “${q}”` : "Produtos disponíveis"}
        </h1>
        {total !== null && (
          <p
            ref={countRef}
            aria-hidden={stale ? "true" : undefined}
            className={countClasses(stale, besideTitle)}
          >
            {formatCount(total, "produto", "produtos")}
          </p>
        )}
      </div>
      {building && (
        <p title={building} className="mt-1 truncate text-lg text-stone-700">
          Comprando para <span className="font-bold">{building}</span>
        </p>
      )}
    </div>
  );
}
