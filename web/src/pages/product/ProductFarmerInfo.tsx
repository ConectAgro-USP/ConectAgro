import type { ProductFarmer } from "../../api/products";
import { Avatar } from "../../components/Avatar";
import { FarmerRating } from "../../components/farmers/FarmerRating";
import type { FarmerReviews } from "../../hooks/useFarmerReviews";

interface ProductFarmerInfoProps {
  farmer: ProductFarmer;
  reviews: FarmerReviews;
}

function Rating({ reviews }: Readonly<{ reviews: FarmerReviews }>) {
  if (reviews.loading) {
    return <p className="text-stone-600">Carregando avaliações...</p>;
  }
  if (reviews.rating === null) {
    return <p className="text-stone-600">Avaliações indisponíveis</p>;
  }
  return <FarmerRating average={reviews.rating.average} count={reviews.rating.count} />;
}

export function ProductFarmerInfo({ farmer, reviews }: Readonly<ProductFarmerInfoProps>) {
  const name = farmer.short_name || farmer.farm_name || "Agricultor";

  return (
    <div className="mt-6 space-y-2">
      <div className="flex items-center gap-3">
        <span className="text-sm text-stone-600">Vendido por</span>
        <div className="flex items-center gap-2 font-semibold text-stone-900">
          <Avatar name={name} url={farmer.picture_url} size="sm" plain />
          <span className="wrap-anywhere">{name}</span>
          {farmer.short_name && farmer.farm_name && (
            <span className="text-sm font-normal wrap-anywhere text-stone-500">({farmer.farm_name})</span>
          )}
        </div>
      </div>
      <Rating reviews={reviews} />
    </div>
  );
}
