import { parseQuantity } from "./catalogParams";

describe("parseQuantity", () => {
  it.each([
    { label: "zero", value: "0", quantity: null },
    { label: "one", value: "1", quantity: 1 },
    { label: "above the API limit", value: "2147483648", quantity: null },
  ])("reads the minimum quantity from the address ($label)", ({ value, quantity }) => {
    expect(parseQuantity(value)).toBe(quantity);
  });
});
