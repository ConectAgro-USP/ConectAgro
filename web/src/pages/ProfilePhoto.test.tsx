import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ProfileRead } from "../api/profiles";
import { shrinkPicture } from "../components/products/shrinkPicture";
import { anaAsBuyer, jsonResponse } from "../test/helpers";
import { choosePicture, SHRUNK, stubPreviews } from "../test/products";
import {
  backdropOf,
  openPhoto,
  photoButton,
  PHOTO_URL,
  renderProfileSession as renderSession,
  waitForClose,
} from "../test/profilePhoto";

vi.mock("../components/products/shrinkPicture");

const resident = anaAsBuyer("APROVADO");
const withPhoto: ProfileRead = { ...resident, picture_url: PHOTO_URL };

function press(dialog: HTMLElement, name: string) {
  return userEvent.click(within(dialog).getByRole("button", { name }));
}

describe("MyProfile, changing the photo", () => {
  beforeEach(() => {
    stubPreviews();
    vi.mocked(shrinkPicture).mockResolvedValue(SHRUNK);
  });

  it("clicking the photo opens the dialog", async () => {
    await renderSession(withPhoto);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(photoButton().querySelector("img")).toHaveAttribute("src", PHOTO_URL);

    const dialog = await openPhoto();

    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog.querySelector("img")).toHaveAttribute("src", PHOTO_URL);
    expect(within(dialog).getByLabelText("Escolher foto")).toHaveFocus();
    expect(within(dialog).getByLabelText("Escolher foto")).toHaveAttribute("accept", "image/*");
    expect(within(dialog).getByRole("button", { name: "Remover foto" })).toBeEnabled();
    expect(within(dialog).getByRole("button", { name: "Cancelar" })).toBeEnabled();
    expect(within(dialog).getByRole("button", { name: "Salvar" })).toBeDisabled();
  });

  it("offers no removal without a photo", async () => {
    await renderSession(resident);

    const dialog = await openPhoto();

    expect(dialog.querySelector("img")).not.toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: "Remover foto" })).not.toBeInTheDocument();
  });

  it("saving a chosen photo uploads it and shows it", async () => {
    const fetchMock = await renderSession(resident, jsonResponse(withPhoto));
    const dialog = await openPhoto();
    await choosePicture();
    expect(dialog.querySelector("img")).toHaveAttribute("src", "blob:foto");

    await press(dialog, "Salvar");

    await waitForClose();
    expect(photoButton().querySelector("img")).toHaveAttribute("src", PHOTO_URL);
    expect(photoButton()).toHaveFocus();
    const [url, request] = fetchMock.mock.calls[1];
    expect(url).toBe("/api/profiles/me/picture");
    expect(request?.method).toBe("POST");
    expect(new Headers(request?.headers).get("Content-Type")).toBe("image/jpeg");
    expect(request?.body).toBe(SHRUNK);
  });

  it("remove photo clears it on save", async () => {
    const fetchMock = await renderSession(withPhoto, jsonResponse(resident));
    const dialog = await openPhoto();

    await press(dialog, "Remover foto");

    expect(dialog.querySelector("img")).not.toBeInTheDocument();
    expect(photoButton().querySelector("img")).toHaveAttribute("src", PHOTO_URL);
    expect(fetchMock).toHaveBeenCalledOnce();

    await press(dialog, "Salvar");

    await waitForClose();
    expect(photoButton().querySelector("img")).not.toBeInTheDocument();
    expect(photoButton()).toHaveTextContent("A");
    expect(fetchMock.mock.calls[1][0]).toBe("/api/profiles/me/picture");
    expect(fetchMock.mock.calls[1][1]?.method).toBe("DELETE");
  });

  it("escape closes the dialog and returns focus", async () => {
    const fetchMock = await renderSession(withPhoto);
    await press(await openPhoto(), "Remover foto");

    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(photoButton()).toHaveFocus();
    expect(photoButton().querySelector("img")).toHaveAttribute("src", PHOTO_URL);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("a click on the backdrop or Cancelar closes without saving", async () => {
    const fetchMock = await renderSession(resident);
    const dialog = await openPhoto();
    await choosePicture();
    await userEvent.click(within(dialog).getByText("Foto do perfil"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await userEvent.click(backdropOf(dialog));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(photoButton()).toHaveFocus();
    await press(await openPhoto(), "Cancelar");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(photoButton()).toHaveFocus();
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
