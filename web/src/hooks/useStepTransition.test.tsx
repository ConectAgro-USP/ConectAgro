import { act, renderHook } from "@testing-library/react";
import { useStepTransition } from "./useStepTransition";

// responde às duas consultas de movimento como um navegador responderia
function stubMotion(allowed: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    media: query,
    matches: query.includes("no-preference") ? allowed : !allowed,
  }));
}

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
    stubMotion(false);
    const then = vi.fn();
    const { result } = renderTransition();

    act(() => result.current.go("back", then));

    expect(then).toHaveBeenCalledOnce();
    expect(result.current.leaving).toBe(false);
  });

  it("waits for the leave animation when motion is allowed", () => {
    stubMotion(true);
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
    stubMotion(true);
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
    stubMotion(true);
    const then = vi.fn();
    const { result } = renderTransition();

    act(() => result.current.go("forward", then));
    act(() => result.current.onAnimationEnd());
    act(() => result.current.onAnimationEnd());
    act(() => vi.advanceTimersByTime(1000));

    expect(then).toHaveBeenCalledOnce();
  });

  it("ignores a second change while the step leaves", () => {
    stubMotion(true);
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
    stubMotion(true);
    const then = vi.fn();
    const { result, unmount } = renderTransition();

    act(() => result.current.go("forward", then));
    unmount();
    act(() => vi.advanceTimersByTime(1000));

    expect(then).not.toHaveBeenCalled();
  });
});
