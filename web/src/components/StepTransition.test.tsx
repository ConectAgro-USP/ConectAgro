import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { useStepTransition } from "../hooks/useStepTransition";
import { allowMotion } from "../test/stepAnimation";
import { StepTransition } from "./StepTransition";

describe("StepTransition", () => {
  it("shows the content of the step", () => {
    render(
      <StepTransition step={1}>
        <p>Seus interesses</p>
      </StepTransition>,
    );

    expect(screen.getByText("Seus interesses")).toBeInTheDocument();
  });

  it("hands the animation end of the wrapper to the transition", () => {
    allowMotion();
    const then = vi.fn();
    const { result } = renderHook(() => useStepTransition());
    act(() => result.current.go("forward", then));
    render(
      <StepTransition step={1} transition={result.current}>
        <p>Seu sítio</p>
      </StepTransition>,
    );

    fireEvent.animationEnd(screen.getByText("Seu sítio").parentElement!);

    expect(then).toHaveBeenCalledOnce();
  });
});
