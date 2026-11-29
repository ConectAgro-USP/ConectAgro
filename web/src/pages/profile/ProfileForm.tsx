import type { ReactNode, SubmitEvent } from "react";
import { AuthLayout } from "../../components/AuthLayout";
import type { LoginInsteadState } from "../../hooks/useLoginInstead";
import type { StepTransitionState } from "../../hooks/useStepTransition";
import { PrimaryButton, SecondaryButton } from "../../components/Button";
import { FormError } from "../../components/FormError";
import { LoginInstead } from "../../components/LoginInstead";

// o que o ProfileSetup passa a cada formulário do passo 3
export interface ProfileStepProps {
  onBack: () => void;
  transition: StepTransitionState;
  loginInstead: LoginInsteadState;
}

interface ProfileFormProps extends ProfileStepProps {
  title: string;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
  error: string;
  pending: boolean;
  children: ReactNode;
}

export function ProfileForm({
  title,
  onSubmit,
  onBack,
  transition,
  loginInstead,
  error,
  pending,
  children,
}: Readonly<ProfileFormProps>) {
  const busy = pending || transition.leaving || loginInstead.pending;
  return (
    <AuthLayout title={title} step={3} transition={transition}>
      <form onSubmit={onSubmit} className="space-y-6">
        {children}
        <FormError message={error} />
        <div className="flex gap-3">
          <SecondaryButton disabled={busy} onClick={onBack}>
            Voltar
          </SecondaryButton>
          <PrimaryButton disabled={busy} className="flex-1">
            Concluir cadastro
          </PrimaryButton>
        </div>
      </form>
      <LoginInstead loginInstead={loginInstead} disabled={pending} />
    </AuthLayout>
  );
}
