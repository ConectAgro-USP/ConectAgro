import { Link } from "react-router";
import { buttonClasses } from "../components/buttonClasses";
import { LogoMark } from "../components/Logo";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

const HOME_LINK_CLASSES = `flex items-center text-base ${buttonClasses("primary")}`;

export function NotFound() {
  useDocumentTitle("Página não encontrada");

  return (
    <main className="min-h-screen bg-stone-50 pb-16 text-stone-900">
      <div className="mx-auto flex max-w-xl flex-col items-center gap-6 px-4 pt-12 text-center">
        <LogoMark />
        <h1 className="text-3xl font-extrabold text-balance sm:text-4xl">Página não encontrada</h1>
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
