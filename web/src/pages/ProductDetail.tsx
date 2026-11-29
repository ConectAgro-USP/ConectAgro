import { useId } from "react";
import { Link, useParams } from "react-router";
import type { ProductDetail as ProductDetailType } from "../api/products";
import { useAuth } from "../auth/AuthContext";
import { SecondaryButton } from "../components/Button";
import { buttonClasses } from "../components/buttonClasses";
import { FormError } from "../components/FormError";
import { ProductPicture } from "../components/ProductPicture";
import { CARD_SURFACE } from "../components/surface";
import { formatFullDate, formatMoney, pricePer } from "../format";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useFarmerReviews } from "../hooks/useFarmerReviews";
import { useProductDetail } from "../hooks/useProductDetail";
import { useReviewables } from "../hooks/useReviewables";
import { ProductActions } from "./product/ProductActions";
import { FarmerReviewList } from "./product/FarmerReviewList";
import { ProductDescription } from "./product/ProductDescription";
import { ProductFarmerInfo } from "./product/ProductFarmerInfo";
import { ProductReviewBox } from "./product/ProductReviewBox";

const HOME_LINK_CLASSES = `flex items-center ${buttonClasses("primary")}`;
const SECTION_CLASSES = "py-8 first:pt-0 last:pb-0";
const SECTION_TITLE_CLASSES = "text-2xl font-bold text-stone-900";

interface ProductSectionsProps {
  product: ProductDetailType;
  onConflict: () => void;
}

// uma leitura das avaliações serve à nota e à lista de comentários
function ProductSections({ product, onConflict }: Readonly<ProductSectionsProps>) {
  const { user, profileType, linkStatus } = useAuth();
  const reviews = useFarmerReviews(product.farmer.public_id);
  const canReview =
    profileType === "apartment" || (profileType === "buyer" && linkStatus === "APROVADO");
  // os filhos pedem antes, e este efeito vem depois do das avaliações
  const reviewables = useReviewables(canReview);
  const titleId = useId();
  const ownReviewId = useId();
  const commentsId = useId();
  const showsOwnReview = !user || profileType === "buyer" || profileType === "apartment";

  return (
    <div className="mx-auto max-w-5xl divide-y divide-stone-300">
      <section
        aria-labelledby={titleId}
        className={`flex flex-col gap-8 md:flex-row md:items-center ${SECTION_CLASSES}`}
      >
        <div className="w-full shrink-0 md:w-72 lg:w-80">
          <ProductPicture url={product.picture_url} className="w-full rounded-2xl" />
        </div>

        <div className="flex flex-1 flex-col">
          <h1
            id={titleId}
            className="text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl"
          >
            {product.name}
          </h1>

          {/* a caixa de compra junta preço, estoque e ações */}
          <div className={`mt-6 p-5 sm:p-6 ${CARD_SURFACE}`}>
            <p className="text-3xl font-bold text-stone-900">
              {formatMoney(product.price)}{" "}
              <span className="text-xl font-semibold text-stone-700">
                {pricePer(product.unit)}
              </span>
            </p>
            <p className="mt-1 text-stone-700">
              Validade{" "}
              <span className="font-semibold text-stone-900 tabular-nums">
                {formatFullDate(product.expiration_date)}
              </span>
            </p>
            <ProductActions product={product} onConflict={onConflict} />
          </div>

          <ProductFarmerInfo farmer={product.farmer} reviews={reviews} />
          <ProductDescription description={product.description} />
        </div>
      </section>

      {showsOwnReview && (
        <section aria-labelledby={ownReviewId} className={SECTION_CLASSES}>
          <h2 id={ownReviewId} className={SECTION_TITLE_CLASSES}>
            Sua avaliação
          </h2>
          <ProductReviewBox
            farmer={product.farmer}
            reviewables={reviewables}
            onReviewed={reviews.pages.restart}
          />
        </section>
      )}

      {reviews.rating !== null && (
        <section aria-labelledby={commentsId} className={SECTION_CLASSES}>
          <h2 id={commentsId} className={SECTION_TITLE_CLASSES}>
            Avaliações com comentário
          </h2>
          <FarmerReviewList reviews={reviews.written} pages={reviews.pages} />
        </section>
      )}
    </div>
  );
}

export function ProductDetail() {
  const { publicId } = useParams<{ publicId: string }>();
  const { product, loading, error, retry, refresh } = useProductDetail(publicId);
  useDocumentTitle(product?.name ?? "Produto");

  if (loading) {
    return (
      <main className="min-h-screen bg-stone-50 px-4 py-8 text-stone-900 sm:px-6">
        <div className="mx-auto max-w-5xl">
          <p className="text-stone-600">Carregando produto...</p>
        </div>
      </main>
    );
  }

  if (error || !product) {
    return (
      <main className="min-h-screen bg-stone-50 px-4 py-8 text-stone-900 sm:px-6">
        <div className="mx-auto max-w-5xl space-y-4">
          <FormError message={error || "Produto não encontrado"} />
          <div className="flex gap-4">
            <SecondaryButton onClick={retry}>Tentar de novo</SecondaryButton>
            <Link to="/" className={HOME_LINK_CLASSES}>
              Voltar ao início
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-stone-50 px-4 py-8 text-stone-900 sm:px-6">
      {/* outro agricultor pede outra leitura das avaliações */}
      <ProductSections key={product.farmer.public_id} product={product} onConflict={refresh} />
    </main>
  );
}
