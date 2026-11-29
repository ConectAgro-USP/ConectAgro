import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { shrinkPicture } from "../components/products/shrinkPicture";
import { anaAsBuyer, jsonResponse } from "../test/helpers";
import { choosePicture, SHRUNK, stubPreviews } from "../test/products";
import {
  backdropOf,
  openPhoto,
  photoButton,
  renderProfileSession as renderSession,
} from "../test/profilePhoto";

vi.mock("../components/products/shrinkPicture");

const UNREADABLE = "Não foi possível abrir esta foto. Escolha outra, em JPEG ou PNG";
const resident = anaAsBuyer("APROVADO");

describe("MyProfile, when the photo does not go", () => {
  beforeEach(() => {
    stubPreviews();
    vi.mocked(shrinkPicture).mockResolvedValue(SHRUNK);
  });

  it("an image the browser cannot read shows an error and sends nothing", async () => {
    vi.mocked(shrinkPicture).mockRejectedValue(new Error("HEIC"));
    const fetchMock = await renderSession(resident);
    const dialog = await openPhoto();

    await choosePicture();

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(UNREADABLE);
    expect(dialog.querySelector("img")).not.toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Salvar" })).toBeDisabled();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it.each([
    [415, "Envie uma foto em JPEG, PNG ou WebP"],
    [429, "Muitas tentativas. Tente novamente mais tarde"],
  ])("%i from the server shows the message in the dialog", async (status, detail) => {
    await renderSession(resident, jsonResponse({ detail }, status));
    const dialog = await openPhoto();
    await choosePicture();

    await userEvent.click(within(dialog).getByRole("button", { name: "Salvar" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(detail);
    expect(screen.getByRole("dialog", { name: "Foto do perfil" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Salvar" })).toBeEnabled();
  });

  it("413 from the server shows the size message", async () => {
    const detail = "A foto deve ter no máximo 1 MB";
    const fetchMock = await renderSession(resident, jsonResponse({ detail }, 413));
    const dialog = await openPhoto();
    await choosePicture();

    await userEvent.click(within(dialog).getByRole("button", { name: "Salvar" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(detail);
    expect(photoButton().querySelector("img")).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("waits for the photo to be ready before saving", async () => {
    vi.mocked(shrinkPicture).mockReturnValue(new Promise(() => {}));
    await renderSession(resident);
    const dialog = await openPhoto();

    await choosePicture();

    expect(within(dialog).getByText("Preparando a foto...")).toBeVisible();
    expect(within(dialog).getByRole("button", { name: "Salvar" })).toBeDisabled();
  });

  it("keeps the dialog open while the photo is being saved", async () => {
    const fetchMock = await renderSession(resident);
    fetchMock.mockReturnValueOnce(new Promise<Response>(() => {}));
    const dialog = await openPhoto();
    await choosePicture();

    await userEvent.click(within(dialog).getByRole("button", { name: "Salvar" }));
    await userEvent.keyboard("{Escape}");
    await userEvent.click(backdropOf(dialog));

    expect(screen.getByRole("dialog", { name: "Foto do perfil" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Salvar" })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "Cancelar" })).toBeDisabled();
  });
});
