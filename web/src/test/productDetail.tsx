import type { ProductDetail as ProductDetailType } from "../api/products";
import type { ReceivedReview } from "../api/reviews";
import { pageBody } from "./helpers";

export const sampleProduct: ProductDetailType = {
  public_id: "prod-123",
  name: "Mandioca Natural",
  description: "Mandioca orgânica plantada no sítio. Sem agrotóxicos e colhida fresca.",
  picture_url: "https://example.com/mandioca.jpg",
  quantity: 25,
  price: "20.00",
  unit: "kg",
  expiration_date: "2099-10-20",
  is_available: true,
  farmer_public_id: "farmer-1",
  created_at: "2026-10-01T10:00:00Z",
  farmer: {
    public_id: "farmer-1",
    short_name: "João Vikator",
    farm_name: "Sítio LabXP",
    picture_url: "https://example.com/joao.jpg",
  },
};

// a média e a contagem valem para todas, a página traz só as escritas
function farmerReviews(written: ReceivedReview[], average: number | null, count: number) {
  return pageBody(written, { average_rating: average, reviews_count: count });
}

export const emptyReviews = farmerReviews([], null, 0);

export const managerContact = {
  recipient_name: "Carlos S.",
  cellphone: "11987654321",
  message: "Olá, Carlos S.! Tenho interesse no produto Mandioca Natural do agricultor João V.",
};
