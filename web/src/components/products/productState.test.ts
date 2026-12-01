import { orange } from "../../test/products";
import { stateOf } from "./productState";

// longe de hoje, porque a validade é contada a partir do dia atual
const PAST = "2020-01-01";
const FUTURE = "2099-01-01";

describe("stateOf", () => {
  it.each([
    {
      label: "paused and expired",
      changes: { is_available: false, expiration_date: PAST },
      state: "paused",
    },
    {
      label: "expired and sold out",
      changes: { expiration_date: PAST, quantity: 0 },
      state: "expired",
    },
    {
      label: "only sold out",
      changes: { expiration_date: FUTURE, quantity: 0 },
      state: "soldOut",
    },
  ])("picks the state that hides the product ($label)", ({ changes, state }) => {
    expect(stateOf({ ...orange, ...changes })).toBe(state);
  });
});
