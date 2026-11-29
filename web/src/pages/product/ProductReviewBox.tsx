import { useState } from "react";
import { Link, useLocation } from "react-router";
import { ApiError } from "../../api/client";
import {
  createReview,
  reviewableKey,
  type ReviewCreate,
  type Reviewable,
} from "../../api/reviews";
import { useAuth } from "../../auth/AuthContext";
import { loginPathFrom } from "../../auth/returnPath";
import { SecondaryButton } from "../../components/Button";
import { FormError } from "../../components/FormError";
import { TEXT_LINK_CLASSES } from "../../components/linkClasses";
import { ReviewForm } from "../../components/reviews/ReviewForm";
import { farmerName, formatFullDay, formatNames } from "../../format";
import { useFocusWithoutScroll } from "../../hooks/useFocusWithoutScroll";
import type { Reviewables } from "../../hooks/useReviewables";

const TEXT_CLASSES = "mt-4 text-lg text-stone-700";
const SENT = "Avaliação enviada. Obrigado!";
const NOTHING =
  "Nada para avaliar agora. Quando uma compra deste agricultor for entregue, " +
  "você poderá avaliá-la aqui.";
// a entrega saiu da lista ou mudou, então a lista é lida de novo
const MOVED = new Set([404, 409]);

function deliveryLine(reviewable: Reviewable): string {
  const products = formatNames(reviewable.product_names);
  if (!reviewable.delivered_at) return products;
  return `Entrega de ${formatFullDay(reviewable.delivered_at)}: ${products}`;
}

function newestFirst(first: Reviewable, second: Reviewable): number {
  return (second.delivered_at ?? "").localeCompare(first.delivered_at ?? "");
}

interface ProductReviewBoxProps {
  farmerPublicId: string;
  // o síndico e o morador aprovado
  canReview: boolean;
  reviewables: Reviewables;
  // a nota e os comentários do agricultor mudaram
  onReviewed: () => void;
}

export function ProductReviewBox({
  farmerPublicId,
  canReview,
  reviewables,
  onReviewed,
}: Readonly<ProductReviewBoxProps>) {
  const { user } = useAuth();
  const location = useLocation();
  // as enviadas saem da fila sem ler a lista de novo
  const [sent, setSent] = useState<string[]>([]);
  // a região de aviso nasce no primeiro envio, vazia, para ser anunciada
  const [status, setStatus] = useState<string | null>(null);
  // o formulário enviado some, então o foco vai para o aviso
  const statusId = useFocusWithoutScroll(status === SENT);

  if (!user) {
    return (
      <p className={TEXT_CLASSES}>
        Entre para avaliar este agricultor.{" "}
        <Link to={loginPathFrom(location)} className={TEXT_LINK_CLASSES}>
          Entrar
        </Link>
      </p>
    );
  }

  if (!canReview) {
    return (
      <p className={TEXT_CLASSES}>Você poderá avaliar depois que o síndico aprovar seu vínculo.</p>
    );
  }

  const waiting = reviewables.reviewables
    .filter((item) => item.farmer_public_id === farmerPublicId)
    .filter((item) => !sent.includes(reviewableKey(item)))
    .sort(newestFirst);
  const next = waiting.at(0);

  async function send(reviewable: Reviewable, values: ReviewCreate) {
    setStatus("");
    try {
      await createReview(reviewable, values);
    } catch (sendError) {
      if (sendError instanceof ApiError && MOVED.has(sendError.status)) reviewables.reload();
      throw sendError;
    }
    setSent((current) => [...current, reviewableKey(reviewable)]);
    setStatus(SENT);
    onReviewed();
  }

  function content() {
    if (reviewables.error) {
      return (
        <div className="mt-4 space-y-4">
          <FormError message={reviewables.error} />
          <SecondaryButton onClick={reviewables.reload}>Tentar de novo</SecondaryButton>
        </div>
      );
    }
    if (!reviewables.loaded) return null;
    if (!next) return <p className={TEXT_CLASSES}>{NOTHING}</p>;
    return (
      <ReviewForm
        key={reviewableKey(next)}
        farmerName={farmerName(next)}
        farmerPictureUrl={next.farmer_picture_url}
        context={deliveryLine(next)}
        initial={{ rating: 0, comment: "" }}
        focusOnMount={false}
        flat
        onSubmit={(values) => send(next, values)}
      />
    );
  }

  return (
    <>
      {status !== null && (
        <output
          id={statusId}
          tabIndex={-1}
          className={status ? "mt-4 block text-lg font-bold text-lime-800" : "block"}
        >
          {status}
        </output>
      )}
      {content()}
    </>
  );
}
