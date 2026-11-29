import type { SubmitEvent } from "react";
import { useAuth } from "../../auth/AuthContext";
import { AuthLayout } from "../../components/AuthLayout";
import { PrimaryButton } from "../../components/Button";
import { LoginInstead } from "../../components/LoginInstead";
import { TextField } from "../../components/TextField";
import type { LoginInsteadState } from "../../hooks/useLoginInstead";
import type { StepTransitionState } from "../../hooks/useStepTransition";

interface AccountReviewProps {
  onContinue: () => void;
  transition: StepTransitionState;
  loginInstead: LoginInsteadState;
}

// a conta já existe, então o passo 1 só mostra o nome e o e-mail
export function AccountReview({
  onContinue,
  transition,
  loginInstead,
}: Readonly<AccountReviewProps>) {
  const { user } = useAuth();

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    onContinue();
  }

  return (
    <AuthLayout title="Criar conta" step={1} transition={transition}>
      <form onSubmit={handleSubmit} className="space-y-6">
        <TextField label="Nome completo" readOnly value={user?.name ?? ""} />
        <TextField label="E-mail" type="email" readOnly value={user?.email ?? ""} />
        <PrimaryButton disabled={transition.leaving || loginInstead.pending} className="w-full">
          Continuar
        </PrimaryButton>
      </form>
      <LoginInstead loginInstead={loginInstead} />
    </AuthLayout>
  );
}
