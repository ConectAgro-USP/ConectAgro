import { SproutIcon } from "lucide-react";
import { useState } from "react";

// recorte fixo de quatro por três, com fundo neutro enquanto a foto carrega
const PICTURE_CLASSES = "aspect-4/3 self-start bg-stone-200";
// a caixa estica com o pai e a foto a preenche sem pesar na altura dele
const FILL_BOX_CLASSES = "relative self-stretch overflow-hidden bg-stone-200";
const FILL_CONTENT_CLASSES = "absolute inset-0";

interface ProductPictureProps {
  url: string | null;
  className: string;
  fill?: boolean;
}

export function ProductPicture({ url, className, fill = false }: Readonly<ProductPictureProps>) {
  const [failed, setFailed] = useState(false);
  const missing = url === null || failed;

  if (fill) {
    return (
      <div
        aria-hidden={missing ? "true" : undefined}
        className={`${FILL_BOX_CLASSES} ${className}`}
      >
        {missing ? (
          <SproutIcon className={`${FILL_CONTENT_CLASSES} m-auto size-10 text-stone-500`} />
        ) : (
          <img
            src={url}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className={`${FILL_CONTENT_CLASSES} size-full object-cover`}
          />
        )}
      </div>
    );
  }
  if (missing) {
    return (
      <div
        aria-hidden="true"
        className={`${PICTURE_CLASSES} ${className} flex items-center justify-center`}
      >
        <SproutIcon className="size-10 text-stone-500" />
      </div>
    );
  }
  return (
    <img
      src={url}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${PICTURE_CLASSES} ${className} object-cover`}
    />
  );
}
