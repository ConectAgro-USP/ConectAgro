import { useState } from "react";

const BASE_CLASSES =
  "flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full " +
  "bg-stone-800 text-xl text-white uppercase";
// o anel separa os avatares que ficam um sobre o outro
const RING_CLASSES = "ring-4 ring-white sm:size-16";

interface AvatarProps {
  name: string;
  plain?: boolean;
  url?: string | null;
  className?: string;
}

export function Avatar({ name, plain = false, url = null, className = "" }: Readonly<AvatarProps>) {
  // guarda a url que falhou, para uma foto nova ser tentada
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const classes = [BASE_CLASSES, plain ? "" : RING_CLASSES, className].filter(Boolean).join(" ");

  return (
    <span aria-hidden="true" className={classes}>
      {url && url !== failedUrl ? (
        <img
          src={url}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(url)}
          className="size-full object-cover"
        />
      ) : (
        <span>{name.charAt(0)}</span>
      )}
    </span>
  );
}
