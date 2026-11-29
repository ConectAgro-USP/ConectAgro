import { fireEvent, render } from "@testing-library/react";
import { ProductPicture } from "./ProductPicture";

describe("ProductPicture with fill", () => {
  it("shows the photo as decoration", () => {
    const { container } = render(
      <ProductPicture fill url="https://example.com/laranja.jpg" className="w-24" />,
    );

    const picture = container.querySelector("img")!;
    expect(picture).toHaveAttribute("src", "https://example.com/laranja.jpg");
    expect(picture).toHaveAttribute("alt", "");
  });

  it("shows the hidden placeholder when the photo fails to load", () => {
    const { container } = render(
      <ProductPicture fill url="https://example.com/quebrada.jpg" className="w-24" />,
    );

    fireEvent.error(container.querySelector("img")!);

    expect(container.querySelector("img")).not.toBeInTheDocument();
    const placeholder = container.firstElementChild!;
    expect(placeholder).toHaveAttribute("aria-hidden", "true");
    expect(placeholder.querySelector("svg")).toBeInTheDocument();
  });

  it("shows the hidden placeholder when there is no photo", () => {
    const { container } = render(<ProductPicture fill url={null} className="w-24" />);

    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
  });
});
