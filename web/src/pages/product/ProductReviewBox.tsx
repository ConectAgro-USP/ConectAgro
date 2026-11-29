import { useState } from "react";
import { Link, useLocation } from "react-router";
import { ApiError } from "../../api/client";
import { createReview, type ReviewCreate, type Reviewable } from "../../api/reviews";
import { useAuth } from "../../auth/AuthContext";
import { loginPathFrom } from "../../auth/returnPath";
import { SecondaryButton } from "../../components/Button";
import { FormError } from "../../components/FormError";
import { ReviewForm } from "../../components/reviews/ReviewForm";
import { farmerName, formatFullDay, formatNames } from "../../format";
import type { Reviewables } from "../../hooks/useReviewables";
import { TEXT_LINK_CLASSES } from "./buyBox";

const TEXT_CLASSES = "mt-4 text-lg text-stone-700";
const SENT = "Avaliação enviada. Obrigado!";
const NOTHING =
  "Nada para avaliar agora. Quando uma compra deste agricultor for entregue, " +
  "você poderá avaliá-la aqui.";
// a entrega saiu da lista ou mudou, então a lista é lida de novo
const MOVED = new Set([404, 409]);

function keyOf(reviewable: Reviewable): string {
  return `${reviewable.purchase_public_id}/${reviewable.farmer_public_id}`;
}

function deliveryLine(reviewable: Reviewable): string {
  const products = formatNames(reviewable.product_names);
  if (!reviewable.delivered_at) return products;
  return `Entrega de ${formatFullDay(reviewable.delivered_at)}: ${products}`;
}

function newestFirst(first: Reviewable, second: Reviewable): number {
  return (second.delivered_at ?? "").localeCompare(first.delivered_at ?? "");
}

interface ProductReviewBoxProps {
  farmer: { public_id: string };
  reviewables: Reviewables;
  // a nota e os comentários do agricultor mudaram
  onReviewed: () => void;
}

export function ProductReviewBox({
  farmer,
  reviewables,
  onReviewed,
}: Readonly<ProductReviewBoxProps>) {
  const { user, profileType, linkStatus } = useAuth();
  const location = useLocation();
  // as enviadas saem da fila sem ler a lista de novo
  const [sent, setSent] = useState<string[]>([]);
  // a região de aviso nasce no primeiro envio, vazia, para ser anunciada
  const [status, setStatus] = useState<string | null>(null);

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

  if (profileType === "buyer" && linkStatus !== "APROVADO") {
    return (
      <p className={TEXT_CLASSES}>Você poderá avaliar depois que o síndico aprovar seu vínculo.</p>
    );
  }

  const waiting = reviewables.reviewables
    .filter((item) => item.farmer_public_id === farmer.public_id && !sent.includes(keyOf(item)))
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
    setSent((current) => [...current, keyOf(reviewable)]);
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
        key={keyOf(next)}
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
        <output className={status ? "mt-4 block text-lg font-bold text-lime-800" : "block"}>
          {status}
        </output>
      )}
      {content()}
    </>
  );
}
