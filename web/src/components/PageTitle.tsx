import { ArrowLeftIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

const BACK_CLASSES =
  "-ml-2 flex size-12 shrink-0 items-center justify-center rounded-full " +
  "hover:bg-stone-200 focus-visible:outline-2 focus-visible:outline-lime-800";

export const PAGE_TITLE_CLASSES = "text-3xl font-extrabold sm:text-4xl";

export type Back = { label: string } & ({ to: string } | { onClick: () => void });

function BackControl({ back }: Readonly<{ back: Back }>) {
  const icon = <ArrowLeftIcon aria-hidden="true" className="size-8" />;
  if ("to" in back) {
    return (
      <Link to={back.to} aria-label={back.label} className={BACK_CLASSES}>
        {icon}
      </Link>
    );
  }
  return (
    <button type="button" onClick={back.onClick} aria-label={back.label} className={BACK_CLASSES}>
      {icon}
    </button>
  );
}

interface PageTitleProps {
  title: string;
  // só a página que tem um pai de verdade mostra a seta
  back?: Back;
  // o que fica à direita do título, como o botão de filtros do histórico
  children?: ReactNode;
  className?: string;
}

export function PageTitle({
  title,
  back,
  children,
  className = "",
}: Readonly<PageTitleProps>) {
  return (
    <div className={["flex items-center gap-3 pt-6 sm:pt-8", className].filter(Boolean).join(" ")}>
      {back && <BackControl back={back} />}
      <h1 className={`mr-auto wrap-anywhere ${PAGE_TITLE_CLASSES}`}>{title}</h1>
      {children}
    </div>
  );
}
