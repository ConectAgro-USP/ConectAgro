import { useNavigate } from "react-router";
import { useAuth } from "../auth/AuthContext";

// por padrão quem sai fica na página inicial aberta, e não no login
export function useLogout(to: string = "/"): () => Promise<void> {
  const { logout } = useAuth();
  const navigate = useNavigate();

  return async () => {
    await logout();
    await navigate(to);
  };
}
