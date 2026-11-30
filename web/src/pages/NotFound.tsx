import { Link } from "react-router";
import { HOME_LINK_CLASSES } from "../components/linkClasses";
import { Logo, LogoMark } from "../components/Logo";
import { PAGE_TITLE_CLASSES } from "../components/PageTitle";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

export function NotFound() {
  useDocumentTitle("Página não encontrada");

  return (
    <main className="min-h-screen bg-stone-50 pb-16 text-stone-900">
      <div className="mx-auto flex max-w-xl flex-col items-center gap-6 px-4 pt-12 text-center">
        <div className="flex flex-col items-center gap-2">
          <LogoMark />
          <p className="text-3xl">
            <Logo />
          </p>
        </div>
        <h1 className={`text-balance ${PAGE_TITLE_CLASSES}`}>Página não encontrada</h1>
        <p className="text-xl text-balance">
          Este endereço não existe no ConectAgro. Confira o link ou volte ao início.
        </p>
        <Link to="/" className={HOME_LINK_CLASSES}>
          Voltar ao início
        </Link>
      </div>
    </main>
  );
}
