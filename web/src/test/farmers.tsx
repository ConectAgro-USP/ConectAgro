import type { FarmerProduct, NearbyFarmer } from "../api/farmers";

export const FIRST_SEARCH = "/api/farmers?max_distance_km=15&page=1&page_size=100";

export const maria: NearbyFarmer = {
  public_id: "agricultor-1",
  name: "Maria S.",
  farm_name: "Sítio Boa Vista",
  distance_km: 3.14,
  available_products_count: 2,
  average_rating: 4.5,
  reviews_count: 70,
  on_time_delivery_percentage: 95.5,
  picture_url: null,
};
// recém-chegado, ninguém avaliou nem recebeu entrega dele
export const joao: NearbyFarmer = {
  public_id: "agricultor-2",
  name: "João V.",
  farm_name: null,
  distance_km: 12,
  available_products_count: 1,
  average_rating: null,
  reviews_count: 0,
  on_time_delivery_percentage: null,
  picture_url: null,
};

export const laranja: FarmerProduct = {
  public_id: "produto-1",
  name: "Laranja",
  description: "Colhida nesta semana",
  picture_url: "https://example.com/laranja.jpg",
  quantity: 30,
  price: "4.99",
  unit: "kg",
  expiration_date: "2026-12-10",
};
export const mandioca: FarmerProduct = {
  public_id: "produto-2",
  name: "Mandioca",
  description: null,
  picture_url: null,
  quantity: 1,
  price: "7.00",
  unit: "kg",
  expiration_date: "2026-11-30",
};
