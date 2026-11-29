import { useAction } from "../hooks/useAction";
import { useLogout } from "../hooks/useLogout";
import { FormError } from "./FormError";

const LINK_BUTTON_CLASSES =
  "rounded font-bold text-lime-800 underline focus-visible:outline-2 " +
  "focus-visible:outline-lime-800";

// o cadastro já abriu a sessão, então sai dela antes de abrir o login
export function LoginInstead() {
  const logout = useLogout("/login");
  const { error, pending, run } = useAction();

  return (
    <div className="mt-6 space-y-3">
      <FormError message={error} />
      <p className="text-center text-stone-600">
        Já tem uma conta?{" "}
        <button
          type="button"
          disabled={pending}
          onClick={() => run(logout)}
          className={LINK_BUTTON_CLASSES}
        >
          Faça login
        </button>
      </p>
    </div>
  );
}
