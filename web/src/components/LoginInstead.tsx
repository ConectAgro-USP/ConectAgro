import type { LoginInsteadState } from "../hooks/useLoginInstead";
import { FormError } from "./FormError";
import { TEXT_LINK_CLASSES } from "./linkClasses";

interface LoginInsteadProps {
  loginInstead: LoginInsteadState;
  disabled?: boolean;
}

export function LoginInstead({ loginInstead, disabled = false }: Readonly<LoginInsteadProps>) {
  return (
    <div className="mt-6 space-y-3">
      <FormError message={loginInstead.error} />
      <p className="text-center text-stone-600">
        Já tem uma conta?{" "}
        <button
          type="button"
          disabled={disabled || loginInstead.pending}
          onClick={loginInstead.leave}
          className={TEXT_LINK_CLASSES}
        >
          Faça login
        </button>
      </p>
    </div>
  );
}
