import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AuthContextValue } from "../auth/AuthContext";
import { ana, fakeAuth, renderWithAuth, stubSilentApi } from "../test/helpers";
import { Address } from "../test/RouterProbe";
import { pickProfile } from "../test/profileSetup";
import { ProfileSetup } from "./ProfileSetup";

const never = () => new Promise<void>(() => {});

function renderSetup(url = "/interesses", overrides: Partial<AuthContextValue> = {}) {
  const auth = fakeAuth({ user: ana, logout: vi.fn(never), ...overrides });
  renderWithAuth(
    <>
      <ProfileSetup />
      <Address />
    </>,
    auth,
    url,
  );
  return auth;
}

function button(name: string) {
  return screen.getByRole("button", { name });
}

function fill(label: string, text: string) {
  return userEvent.type(screen.getByLabelText(label), text);
}

describe("profile setup, log in instead", () => {
  it("disables the step 2 buttons while logging out", async () => {
    renderSetup();

    await userEvent.click(button("Faça login"));

    expect(button("Continuar")).toBeDisabled();
    expect(button("Voltar")).toBeDisabled();
  });

  it("disables the step 1 button while logging out", async () => {
    renderSetup();
    await userEvent.click(button("Voltar"));

    await userEvent.click(button("Faça login"));

    expect(button("Continuar")).toBeDisabled();
  });

  it("disables the step 3 buttons while logging out", async () => {
    renderSetup();
    await pickProfile("Quero vender");

    await userEvent.click(button("Faça login"));

    expect(button("Concluir cadastro")).toBeDisabled();
    expect(button("Voltar")).toBeDisabled();
  });

  it("disables the login while the profile is being saved", async () => {
    stubSilentApi();
    renderSetup("/interesses", { saveProfile: vi.fn(never) });
    await pickProfile("Quero vender");
    await fill("Celular", "11944644502");
    await fill("Nome do sítio ou da horta", "Sítio Boa Vista");
    await fill("CEP do sítio", "13560000");
    await fill("CPF", "52998224725");

    await userEvent.click(button("Concluir cadastro"));

    expect(button("Faça login")).toBeDisabled();
  });

  it("keeps the page to return to on the login", async () => {
    renderSetup("/interesses?proximo=%2Fcarrinho", { logout: vi.fn().mockResolvedValue(undefined) });

    await userEvent.click(button("Faça login"));

    await waitFor(() =>
      expect(screen.getByTestId("address")).toHaveTextContent("/login?proximo=%2Fcarrinho"),
    );
  });
});
