import { Outlet, useLocation } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { showsWaitingScreen } from "../restrictedPages";
import { AppHeader, VisitorHeader } from "./AppHeader";
import { BOTTOM_BAR_SPACE, BottomNav } from "./BottomNav";

export function AppShell() {
  const { user, profileType, linkStatus } = useAuth();
  const { pathname } = useLocation();

  // o visitante não tem barra inferior, então a página não reserva espaço
  if (!user) {
    return (
      <>
        <VisitorHeader />
        <Outlet />
      </>
    );
  }

  // a tela de espera ocupa a página inteira, sem o cabeçalho
  if (showsWaitingScreen(pathname, profileType, linkStatus)) {
    return <Outlet />;
  }

  return (
    <>
      <AppHeader />
      <BottomNav />
      <div className={BOTTOM_BAR_SPACE}>
        <Outlet />
      </div>
    </>
  );
}
