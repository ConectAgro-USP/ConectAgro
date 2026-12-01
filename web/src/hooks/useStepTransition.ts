import { useEffect, useRef, useState } from "react";

export type StepDirection = "forward" | "back";

type Motion = { phase: "leave" | "enter"; direction: StepDirection };

export interface StepTransitionState {
  leaving: boolean;
  className: string;
  go: (direction: StepDirection, then: () => void) => void;
  onAnimationEnd: () => void;
}

// a saída leva 180 ms, o resto é folga para quando o evento não vem
const FALLBACK_MS = 400;
const MOTION_QUERY = "(prefers-reduced-motion: no-preference)";

const LEAVE_CLASSES: Record<StepDirection, string> = {
  forward: "motion-safe:animate-step-out-left",
  back: "motion-safe:animate-step-out-right",
};
const ENTER_CLASSES: Record<StepDirection, string> = {
  forward: "animate-step-in-right",
  back: "animate-step-in-left",
};

// o jsdom não tem matchMedia, e sem ele a troca é imediata
function motionAllowed(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia(MOTION_QUERY).matches;
}

export function useStepTransition(): StepTransitionState {
  const [motion, setMotion] = useState<Motion | null>(null);
  const pending = useRef<(() => void) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  function finishLeaving() {
    const then = pending.current;
    if (!then) return;
    pending.current = null;
    clearTimeout(timer.current);
    setMotion((current) => current && { phase: "enter", direction: current.direction });
    then();
  }

  function go(direction: StepDirection, then: () => void) {
    // um segundo clique durante a saída não pode pular outro passo
    if (pending.current) return;
    if (!motionAllowed()) {
      then();
      return;
    }
    pending.current = then;
    setMotion({ phase: "leave", direction });
    timer.current = setTimeout(finishLeaving, FALLBACK_MS);
  }

  let className = "";
  if (motion) {
    const classes = motion.phase === "leave" ? LEAVE_CLASSES : ENTER_CLASSES;
    className = classes[motion.direction];
  }

  return {
    leaving: motion?.phase === "leave",
    className,
    go,
    onAnimationEnd: finishLeaving,
  };
}
