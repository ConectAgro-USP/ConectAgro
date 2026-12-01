import { withProduct } from "./farmerParams";

const TEN_PRODUCTS = [
  "Abóbora",
  "Alface",
  "Batata",
  "Cebola",
  "Cenoura",
  "Laranja",
  "Limão",
  "Mandioca",
  "Milho",
  "Tomate",
];

describe("withProduct", () => {
  it("keeps at most ten different products", () => {
    expect(withProduct(TEN_PRODUCTS, "Couve")).toEqual(TEN_PRODUCTS);
    expect(withProduct(["Alface"], "alface")).toEqual(["Alface"]);
    expect(withProduct(["Alface"], "   ")).toEqual(["Alface"]);
    expect(withProduct(["Alface"], "  Tomate  ")).toEqual(["Alface", "Tomate"]);
    expect(withProduct([], "a".repeat(201))).toEqual(["a".repeat(200)]);
  });
});
