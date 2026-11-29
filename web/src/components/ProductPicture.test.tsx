import { fireEvent, render } from "@testing-library/react";
import { ProductPicture } from "./ProductPicture";

describe("ProductPicture", () => {
  it("shows the photo as decoration, with empty alt text", () => {
    const { container } = render(
      <ProductPicture url="https://example.com/laranja.jpg" className="w-24" />,
    );

    const picture = container.querySelector("img")!;
    expect(picture).toHaveAttribute("src", "https://example.com/laranja.jpg");
    expect(picture).toHaveAttribute("alt", "");
  });

  it("shows the sprout when the photo is missing or fails to load", () => {
    const { container } = render(
      <ProductPicture url="https://example.com/quebrada.jpg" className="w-24" />,
    );

    fireEvent.error(container.querySelector("img")!);

    expect(container.querySelector("img")).not.toBeInTheDocument();
    const placeholder = container.firstElementChild!;
    expect(placeholder).toHaveAttribute("aria-hidden", "true");
    expect(placeholder.querySelector("svg")).toHaveClass("lucide-sprout");
  });
});
