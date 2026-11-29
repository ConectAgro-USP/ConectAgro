import { fireEvent, render } from "@testing-library/react";
import { Avatar } from "./Avatar";

describe("Avatar", () => {
  it("shows the picture when there is a url", () => {
    const { container } = render(<Avatar name="Maria" url="https://example.com/maria.jpg" />);

    const picture = container.querySelector("img")!;
    expect(picture).toHaveAttribute("src", "https://example.com/maria.jpg");
    expect(picture).toHaveAttribute("alt", "");
    expect(picture).toHaveAttribute("referrerpolicy", "no-referrer");
    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
    expect(container).not.toHaveTextContent("M");
  });

  it("falls back to the initial when the picture fails", () => {
    const { container } = render(<Avatar name="Maria" url="https://example.com/quebrada.jpg" />);

    fireEvent.error(container.querySelector("img")!);

    expect(container.querySelector("img")).not.toBeInTheDocument();
    expect(container.querySelector('[aria-hidden="true"] > span')).toHaveTextContent("M");
  });

  it("tries a new picture after the url changes", () => {
    const { container, rerender } = render(
      <Avatar name="Maria" url="https://example.com/quebrada.jpg" />,
    );
    fireEvent.error(container.querySelector("img")!);

    rerender(<Avatar name="Maria" url="https://example.com/nova.jpg" />);

    expect(container.querySelector("img")).toHaveAttribute("src", "https://example.com/nova.jpg");
  });

  it("shows the initial without url", () => {
    const { container } = render(<Avatar name="Maria" />);

    expect(container.querySelector("img")).not.toBeInTheDocument();
    expect(container.querySelector('[aria-hidden="true"] > span')).toHaveTextContent("M");
  });

  it("shows the initial when the url is null", () => {
    const { container } = render(<Avatar name="Osvaldo" url={null} />);

    expect(container.querySelector("img")).not.toBeInTheDocument();
    expect(container.querySelector('[aria-hidden="true"] > span')).toHaveTextContent("O");
  });
});
