import { useEffect } from "react";
import { useAuth } from "../auth/AuthContext";

// o síndico pode ter respondido, então a situação recarrega ao abrir
export function useLinkStatusRefresh() {
  const { linkStatus, refreshUser } = useAuth();
  const unlinked = linkStatus === "PENDENTE" || linkStatus === "RECUSADO";

  useEffect(() => {
    if (unlinked) refreshUser().catch((error: unknown) => console.error(error));
  }, [unlinked, refreshUser]);
}
