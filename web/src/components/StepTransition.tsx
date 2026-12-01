import type { ReactNode } from "react";
import type { StepDirection, StepTransitionState } from "../hooks/useStepTransition";

// só a primeira entrada, sem o gancho, e por isso com a guarda de movimento
const FIRST_ENTER_CLASSES: Record<StepDirection, string> = {
  forward: "motion-safe:animate-step-in-right",
  back: "motion-safe:animate-step-in-left",
};

interface StepTransitionProps {
  // outro valor monta o passo de novo
  step: unknown;
  // de onde o passo entra quando a página abre já nele
  enter?: StepDirection;
  // o gancho da página, que decide a saída e a entrada seguintes
  transition?: StepTransitionState;
  children: ReactNode;
}

export function StepTransition({
  step,
  enter,
  transition,
  children,
}: Readonly<StepTransitionProps>) {
  const firstEnter = enter ? FIRST_ENTER_CLASSES[enter] : "";
  return (
    <div
      key={String(step)}
      className={transition?.className || firstEnter}
      onAnimationEnd={transition?.onAnimationEnd}
    >
      {children}
    </div>
  );
}
