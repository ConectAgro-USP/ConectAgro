import { render, screen } from "@testing-library/react";
import type { PictureChoice } from "../../hooks/usePictureChoice";
import { PictureField } from "./PictureField";

const choice: PictureChoice = {
  chosen: null,
  preparing: false,
  error: "",
  choose: vi.fn(),
};

describe("PictureField, the button that picks the photo", () => {
  it("picture picker says Escolher foto", () => {
    render(<PictureField current={null} choice={choice} />);

    expect(screen.getByLabelText("Escolher foto")).toBeInTheDocument();
    expect(screen.queryByLabelText("Tirar ou escolher foto")).not.toBeInTheDocument();
  });

  it("picture picker says Trocar foto once there is a photo", () => {
    render(<PictureField current="https://example.com/laranja.png" choice={choice} />);

    expect(screen.getByLabelText("Trocar foto")).toBeInTheDocument();
    expect(screen.queryByLabelText("Escolher foto")).not.toBeInTheDocument();
  });

  it("picture picker still accepts images", () => {
    render(<PictureField current={null} choice={choice} />);

    expect(screen.getByLabelText("Escolher foto")).toHaveAttribute("accept", "image/*");
  });
});
