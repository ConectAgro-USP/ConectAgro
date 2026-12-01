import type { CatalogProduct } from "../api/products";

export const feijao: CatalogProduct = {
  public_id: "produto-1",
  name: "Feijão carioca",
  description: "Colhido nesta semana",
  picture_url: null,
  quantity: 30,
  price: "9.00",
  unit: "kg",
  expiration_date: "2099-12-10",
  farmer_public_id: "agricultor-1",
  created_at: "2026-11-20T12:00:00Z",
  farmer_short_name: "João S.",
  farmer_farm_name: "Sítio Borba",
  farmer_average_rating: 4.5,
  farmer_reviews_count: 2,
};

export const couve: CatalogProduct = { ...feijao, public_id: "produto-2", name: "Couve" };
