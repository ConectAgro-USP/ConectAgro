import { act, renderHook } from "@testing-library/react";
import { allowMotion } from "../test/stepAnimation";
import { useStepTransition } from "./useStepTransition";

function renderTransition() {
  return renderHook(() => useStepTransition());
}

describe("useStepTransition", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("runs the step change at once without matchMedia", () => {
    const then = vi.fn();
    const { result } = renderTransition();

    act(() => result.current.go("forward", then));

    expect(then).toHaveBeenCalledOnce();
    expect(result.current.leaving).toBe(false);
  });

  it("runs the step change at once with reduced motion", () => {
    allowMotion(false);
    const then = vi.fn();
    const { result } = renderTransition();

    act(() => result.current.go("back", then));

    expect(then).toHaveBeenCalledOnce();
    expect(result.current.leaving).toBe(false);
  });

  it("waits for the leave animation when motion is allowed", () => {
    allowMotion(true);
    const then = vi.fn();
    const { result } = renderTransition();

    act(() => result.current.go("forward", then));

    expect(then).not.toHaveBeenCalled();
    expect(result.current.leaving).toBe(true);

    act(() => result.current.onAnimationEnd());

    expect(then).toHaveBeenCalledOnce();
    expect(result.current.leaving).toBe(false);
  });

  it("falls back to a timer when no animation event comes", () => {
    vi.useFakeTimers();
    allowMotion(true);
    const then = vi.fn();
    const { result } = renderTransition();

    act(() => result.current.go("back", then));
    act(() => vi.advanceTimersByTime(399));

    expect(then).not.toHaveBeenCalled();
    expect(result.current.leaving).toBe(true);

    act(() => vi.advanceTimersByTime(1));

    expect(then).toHaveBeenCalledOnce();
    expect(result.current.leaving).toBe(false);
  });

  it("runs then only once", () => {
    vi.useFakeTimers();
    allowMotion(true);
    const then = vi.fn();
    const { result } = renderTransition();

    act(() => result.current.go("forward", then));
    act(() => result.current.onAnimationEnd());
    act(() => result.current.onAnimationEnd());
    act(() => vi.advanceTimersByTime(1000));

    expect(then).toHaveBeenCalledOnce();
  });

  it("ignores a second change while the step leaves", () => {
    allowMotion(true);
    const first = vi.fn();
    const second = vi.fn();
    const { result } = renderTransition();

    act(() => result.current.go("forward", first));
    act(() => result.current.go("forward", second));
    act(() => result.current.onAnimationEnd());

    expect(first).toHaveBeenCalledOnce();
    expect(second).not.toHaveBeenCalled();
  });

  it("drops the timer when the component unmounts", () => {
    vi.useFakeTimers();
    allowMotion(true);
    const then = vi.fn();
    const { result, unmount } = renderTransition();

    act(() => result.current.go("forward", then));
    unmount();
    act(() => vi.advanceTimersByTime(1000));

    expect(then).not.toHaveBeenCalled();
  });
});
