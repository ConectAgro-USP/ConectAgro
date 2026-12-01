import { Logo } from "../../components/Logo";

// a marca grande é só enfeite, então o leitor de tela lê apenas o texto
export function VisitorWelcome() {
  return (
    <div className="overflow-x-clip border-b border-stone-200 bg-stone-100 px-4 py-8 text-center text-stone-900 sm:py-10">
      <p
        aria-hidden="true"
        className="text-5xl leading-tight tracking-tight sm:text-7xl md:text-8xl xl:text-9xl"
      >
        <Logo />
      </p>
      <p className="mt-2 text-lg text-balance sm:text-xl md:mt-4">
        Conectando residências à agricultura familiar
      </p>
    </div>
  );
}
