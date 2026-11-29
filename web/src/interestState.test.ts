import { interestState } from "./interestState";
import { delivered, inPurchase } from "./test/productInterest";

describe("interestState", () => {
  it.each([
    { label: "purchase in progress", interest: inPurchase, state: "purchase" },
    { label: "purchase delivered", interest: delivered, state: "delivered" },
  ])("tells where the interest is ($label)", ({ interest, state }) => {
    expect(interestState(interest)).toBe(state);
  });
});
