import { useState, type SubmitEvent } from "react";
import { useLocation } from "react-router";
import type { ProfileType } from "../api/profiles";
import { AuthLayout } from "../components/AuthLayout";
import { PrimaryButton, SecondaryButton } from "../components/Button";
import { LoginInstead } from "../components/LoginInstead";
import { CHECKED_OUTLINE } from "../components/selection";
import { useLoginInstead } from "../hooks/useLoginInstead";
import { useStepTransition, type StepDirection } from "../hooks/useStepTransition";
import { AccountReview } from "./profile/AccountReview";
import { ApartmentForm } from "./profile/ApartmentForm";
import { BuyerForm } from "./profile/BuyerForm";
import { FarmerForm } from "./profile/FarmerForm";

const OPTION_CLASSES =
  "flex h-20 cursor-pointer items-center rounded-xl border border-stone-400 px-6 text-xl " +
  "font-bold has-checked:border-lime-800 " + CHECKED_OUTLINE + " " +
  "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 " +
  "has-focus-visible:outline-lime-800";

const PROFILE_QUESTION = "Como você vai usar o ConectAgro?";

const OPTIONS:{ type: ProfileType; label: string }[] = [
  { type: "buyer", label: "Quero comprar" },
  { type: "farmer", label: "Quero vender" },
  { type: "apartment", label: "Sou síndico" },
];

type Step = 1 | 2 | 3;

export function ProfileSetup() {
  // todo mundo sem perfil começa no passo 2, o 1 só aparece pelo Voltar
  const [step, setStep] = useState<Step>(2);
  const [chosenProfile, setChosenProfile] = useState<ProfileType>("buyer");
  const transition = useStepTransition();
  const loginInstead = useLoginInstead();
  const location = useLocation();
  // só quem acabou de sair do passo 1 do cadastro vê o passo 2 entrar
  const arrival = location.state as { step?: StepDirection } | null;
  const enter = arrival?.step === "forward" ? "forward" : undefined;

  function moveTo(direction: StepDirection, next: Step) {
    transition.go(direction, () => {
      loginInstead.forgetError();
      setStep(next);
    });
  }

  if (step === 1) {
    return (
      <AccountReview
        transition={transition}
        loginInstead={loginInstead}
        onContinue={() => moveTo("forward", 2)}
      />
    );
  }

  if (step === 3) {
    const stepProps = { transition, loginInstead, onBack: () => moveTo("back", 2) };
    if (chosenProfile === "farmer") return <FarmerForm {...stepProps} />;
    if (chosenProfile === "apartment") return <ApartmentForm {...stepProps} />;
    return <BuyerForm {...stepProps} />;
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    moveTo("forward", 3);
  }

  const busy = transition.leaving || loginInstead.pending;
  return (
    <AuthLayout title="Seus interesses" step={2} enter={enter} transition={transition}>
      <form onSubmit={handleSubmit} className="space-y-6">
        <fieldset className="space-y-3">
          <legend className="sr-only">{PROFILE_QUESTION}</legend>
          {OPTIONS.map((option) => (
            <label key={option.type} className={OPTION_CLASSES}>
              <input
                type="radio"
                name="profile"
                className="sr-only"
                checked={chosenProfile === option.type}
                onChange={() => setChosenProfile(option.type)}
              />
              {option.label}
            </label>
          ))}
        </fieldset>
        <div className="flex gap-3">
          <SecondaryButton disabled={busy} onClick={() => moveTo("back", 1)}>
            Voltar
          </SecondaryButton>
          <PrimaryButton disabled={busy} className="flex-1">
            Continuar
          </PrimaryButton>
        </div>
      </form>
      <LoginInstead loginInstead={loginInstead} />
    </AuthLayout>
  );
}
