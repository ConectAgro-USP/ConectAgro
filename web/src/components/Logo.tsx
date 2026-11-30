import logoMark from "../assets/logo-mark.png";

export function Logo() {
  return (
    <>
      Conect<span className="font-bold text-lime-600">Agro</span>
    </>
  );
}

// a folha é só enfeite, então o leitor de tela a ignora
export function LogoMark() {
  return <img src={logoMark} alt="" width={192} height={153} className="w-16" />;
}

export function BrandStack() {
  return (
    <div className="flex flex-col items-center gap-2">
      <LogoMark />
      <p className="text-3xl">
        <Logo />
      </p>
    </div>
  );
}
