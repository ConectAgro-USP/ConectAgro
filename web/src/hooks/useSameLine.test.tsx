import { act, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { useSameLine } from "./useSameLine";

// o jsdom não mede nem observa, então o teste diz onde a contagem começa
let countTop = 0;
let resize = () => {};

function stubLayout() {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      callback: () => void;
      constructor(callback: () => void) {
        this.callback = callback;
      }
      observe() {
        resize = this.callback;
        this.callback();
      }
      disconnect() {
        resize = () => {};
      }
    },
  );
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLElement,
  ) {
    const top = this.tagName === "H1" ? 0 : countTop;
    const height = this.tagName === "H1" ? 40 : 28;
    return { top, bottom: top + height } as DOMRect;
  });
}

function Title({ shown }: Readonly<{ shown: boolean }>) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [ref, sameLine] = useSameLine<HTMLParagraphElement>(titleRef, shown);
  return (
    <div>
      <h1 ref={titleRef}>Resultados para “Couve”</h1>
      <p ref={ref}>{sameLine ? "same line" : "own line"}</p>
    </div>
  );
}

describe("useSameLine", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    resize = () => {};
  });

  it("says the element shares the line when it starts beside the title", () => {
    stubLayout();
    countTop = 12;
    render(<Title shown />);

    expect(screen.getByText("same line")).toBeInTheDocument();
  });

  it("says the element has its own line when it starts under the title", () => {
    stubLayout();
    countTop = 44;
    render(<Title shown />);

    expect(screen.getByText("own line")).toBeInTheDocument();
  });

  it("measures again when the line changes size", () => {
    stubLayout();
    countTop = 44;
    render(<Title shown />);

    countTop = 12;
    act(() => resize());

    expect(screen.getByText("same line")).toBeInTheDocument();
  });

  it("keeps the last answer while the element is not shown", () => {
    stubLayout();
    countTop = 12;
    const { rerender } = render(<Title shown />);

    rerender(<Title shown={false} />);
    countTop = 44;
    act(() => resize());

    expect(screen.getByText("same line")).toBeInTheDocument();
  });

  it("does not say the element shares the line without ResizeObserver", () => {
    render(<Title shown />);

    expect(screen.getByText("own line")).toBeInTheDocument();
  });
});
