import { farmerName, formatQuantity, formatRating, pricePer, sellerName } from "./format";

describe("formatQuantity", () => {
  it.each([
    { label: "one unit", count: 1, unit: "unidade", text: "1 unidade" },
    { label: "two units", count: 2, unit: "unidade", text: "2 unidades" },
    { label: "unknown unit", count: 2, unit: "caixa", text: "2 kg" },
  ])("writes the quantity with its unit ($label)", ({ count, unit, text }) => {
    expect(formatQuantity(count, unit)).toBe(text);
  });
});

describe("formatDay", () => {
  const machineZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  afterEach(() => {
    // apagar o TZ não devolve a zona da máquina
    vi.stubEnv("TZ", machineZone);
    vi.useRealTimers();
  });

  it("shows the day in Brasília", async () => {
    // fora de Brasília o dia local seria 01/11, e o formatador nasce no import
    vi.stubEnv("TZ", "UTC");
    vi.resetModules();
    const { daysUntil, formatDay, formatFullDay, groupByMonth } = await import("./format");
    const moment = "2026-11-01T02:00:00Z";

    expect(formatDay(moment)).toBe("31/10");
    expect(formatFullDay(moment)).toBe("31/10/2026");
    expect(groupByMonth([moment], (item) => item)).toEqual([["outubro de 2026", [moment]]]);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(moment);
    expect(daysUntil("2026-11-01")).toBe(1);
  });
});

describe("format", () => {
  it("names the units, the ratings and the farmers", () => {
    const words = {
      kg: ["kg", "kg", "quilo"],
      unidade: ["unidade", "unidades", "unidade"],
      duzia: ["dúzia", "dúzias", "dúzia"],
      maco: ["maço", "maços", "maço"],
      litro: ["litro", "litros", "litro"],
    };

    for (const [unit, [one, many, name]] of Object.entries(words)) {
      expect(formatQuantity(1, unit), unit).toBe(`1 ${one}`);
      expect(formatQuantity(2, unit), unit).toBe(`2 ${many}`);
      expect(pricePer(unit), unit).toBe(`por ${name}`);
    }
    expect(formatRating(3)).toBe("3,0");
    expect(farmerName({ farmer_short_name: "" })).toBe("Agricultor");
    expect(sellerName({ short_name: "", farm_name: null })).toBe("Agricultor");
  });
});
