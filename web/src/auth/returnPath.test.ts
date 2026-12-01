import { rememberReturn, safeReturnPath, takeReturn } from "./returnPath";

const STORAGE_KEY = "conectagro:proximo";

describe("safeReturnPath", () => {
  it.each([
    {
      label: "path of the site",
      values: ["/perfil", "/meus produtos"],
      paths: ["/perfil", "/meus produtos"],
    },
    {
      label: "address without protocol",
      // o navegador tira o TAB, e o endereço vira o de outro site
      values: ["//evil.example", "evil.example", "/\t/evil.example"],
      paths: ["/", "/", "/"],
    },
    { label: "address with a backslash", values: ["/\\evil.example"], paths: ["/"] },
  ])("only returns to a path of the site ($label)", ({ values, paths }) => {
    expect(values.map((value) => safeReturnPath(value))).toEqual(paths);
  });
});

describe("takeReturn", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("keeps the page for the Google round trip", () => {
    rememberReturn("/perfil");
    expect(takeReturn()).toBe("/perfil");
    expect(takeReturn()).toBeNull();
    rememberReturn("/perfil");
    rememberReturn("/");
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
    // a aba guarda o que outro código escrever, e a volta confere de novo
    sessionStorage.setItem(STORAGE_KEY, "/perfil\u007f");
    expect(takeReturn()).toBeNull();
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Armazenamento bloqueado", "SecurityError");
    });
    expect(takeReturn()).toBeNull();
  });
});
