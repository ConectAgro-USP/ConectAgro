import { useState } from "react";

const MAX_LENGTH = 250;

interface ProductDescriptionProps {
  description: string | null;
}

export function ProductDescription({ description }: Readonly<ProductDescriptionProps>) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="mt-6">
      {description ? (
        <>
          <p className="leading-relaxed wrap-anywhere whitespace-pre-line text-stone-700">
            {expanded || description.length <= MAX_LENGTH
              ? description
              : `${description.slice(0, MAX_LENGTH)}...`}
          </p>
          {description.length > MAX_LENGTH && (
            <button
              type="button"
              onClick={() => setExpanded(!expanded)}
              className="mt-2 text-sm font-bold text-lime-800 underline hover:text-lime-900"
            >
              {expanded ? "Ler menos" : "Ler mais"}
            </button>
          )}
        </>
      ) : (
        <p className="italic text-stone-500">Nenhuma descrição informada para este produto.</p>
      )}
    </div>
  );
}
