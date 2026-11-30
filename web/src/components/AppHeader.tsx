import { LogInIcon, LogOutIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { loginPathFrom } from "../auth/returnPath";
import { useAction } from "../hooks/useAction";
import { useLogout } from "../hooks/useLogout";
import { navigationOf, PROFILE_DESTINATION, type NavDestination } from "../restrictedPages";
import { buttonClasses } from "./buttonClasses";
import { CartLink } from "./CartLink";
import { FormError } from "./FormError";
import { HEADER_FOCUS_CLASSES, headerItemClasses, type HeaderSize } from "./headerClasses";
import { HeaderSearch } from "./HeaderSearch";
import { Logo } from "./Logo";

const LOGIN_CLASSES =
  `flex shrink-0 items-center gap-2 whitespace-nowrap ${buttonClasses("primary", "compact")}`;
const LOGO_SIZES: Record<HeaderSize, string> = {
  regular: "text-3xl",
  compact: "text-3xl lg:text-2xl xl:text-3xl",
};
// com seis links no meio, a linha do síndico só cabe em 1024 px se diminuir
const CROWDED_ROW_LINKS = 6;

function DestinationLink({ page, size }: Readonly<{ page: NavDestination; size: HeaderSize }>) {
  return (
    <NavLink
      to={page.path}
      end={page.path === "/"}
      className={({ isActive }) => headerItemClasses(size, isActive)}
    >
      <page.icon aria-hidden="true" className="size-6 shrink-0" />
      {page.label}
    </NavLink>
  );
}

function HomeLink({ size = "regular" }: Readonly<{ size?: HeaderSize }>) {
  return (
    <Link to="/" className={`shrink-0 rounded-lg ${LOGO_SIZES[size]} ${HEADER_FOCUS_CLASSES}`}>
      <Logo />
    </Link>
  );
}

// traço fino entre a logo, os links e a conta
function Separator() {
  return <span aria-hidden="true" className="hidden h-10 w-px shrink-0 bg-stone-300 lg:block" />;
}

function HeaderFrame({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <header className="border-b border-stone-200 bg-white px-4 text-stone-900 sm:px-6">
      <div className="mx-auto max-w-7xl">{children}</div>
    </header>
  );
}

// quem não entrou vê o botão de entrar no lugar do perfil
export function VisitorHeader() {
  const location = useLocation();

  return (
    <HeaderFrame>
      <div className="flex min-h-16 items-center gap-4 py-2">
        <HomeLink />
        {/* abaixo de 1024 px a busca fica no catálogo */}
        <div className="hidden min-w-0 flex-1 lg:block">
          <HeaderSearch />
        </div>
        <Link to={loginPathFrom(location)} className={`ml-auto ${LOGIN_CLASSES}`}>
          <LogInIcon aria-hidden="true" className="size-5 shrink-0" />
          Entrar
        </Link>
      </div>
    </HeaderFrame>
  );
}

export function AppHeader() {
  const { profileType } = useAuth();
  const logout = useLogout();
  const { error, pending, run } = useAction();
  const { tabs, more } = navigationOf(profileType);
  const links = [...tabs, ...more];
  const size: HeaderSize = links.length >= CROWDED_ROW_LINKS ? "compact" : "regular";

  return (
    <HeaderFrame>
      <div className="flex min-h-16 items-center gap-4 py-1">
        <HomeLink size={size} />
        <Separator />
        {/* abaixo de 1024 px os links ficam na barra inferior */}
        <nav aria-label="Menu principal" className="hidden min-w-0 flex-1 justify-center lg:flex">
          {/* 1fr sem minmax, iguais e nunca mais estreitas que o rótulo */}
          <ul className="grid auto-cols-[1fr] grid-flow-col gap-1">
            {links.map((page) => (
              <li key={page.path}>
                <DestinationLink page={page} size={size} />
              </li>
            ))}
          </ul>
        </nav>
        <Separator />
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <CartLink size={size} />
          <div className="hidden items-center gap-1 lg:flex">
            <DestinationLink page={PROFILE_DESTINATION} size={size} />
            <button
              type="button"
              disabled={pending}
              onClick={() => run(logout)}
              className={`${headerItemClasses(size)} disabled:opacity-60`}
            >
              <LogOutIcon aria-hidden="true" className="size-6 shrink-0" />
              Sair
            </button>
          </div>
        </div>
      </div>
      <div className="pb-3 empty:hidden">
        <FormError message={error} />
      </div>
    </HeaderFrame>
  );
}
