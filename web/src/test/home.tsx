import type { ReceivedReviews } from "../api/reviews";
import type { Sale } from "../api/sales";
import { jsonResponse } from "./helpers";

export const NO_REVIEWS: ReceivedReviews = { average_rating: null, reviews_count: 0, reviews: [] };

export function salesPage(sales: Sale[], total = sales.length, expected = "0.00"): Response {
  return jsonResponse({
    items: sales,
    total,
    page: 1,
    page_size: 20,
    total_pages: total > 0 ? 1 : 0,
    realized_total: "0.00",
    expected_total: expected,
    counterparts: [],
  });
}
