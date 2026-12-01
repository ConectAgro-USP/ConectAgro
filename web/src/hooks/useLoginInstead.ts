import { useSearchParams } from "react-router";
import { RETURN_PARAM, safeReturnPath, withReturn } from "../auth/returnPath";
import { useAction } from "./useAction";
import { useLogout } from "./useLogout";

export interface LoginInsteadState {
  error: string;
  pending: boolean;
  leave: () => void;
  forgetError: () => void;
}

// o cadastro já abriu a sessão, então sai dela antes de abrir o login
export function useLoginInstead(): LoginInsteadState {
  const [searchParams] = useSearchParams();
  const next = safeReturnPath(searchParams.get(RETURN_PARAM));
  const logout = useLogout(withReturn("/login", next));
  const { error, setError, pending, run } = useAction();

  return {
    error,
    pending,
    leave: () => run(logout),
    forgetError: () => setError(""),
  };
}
