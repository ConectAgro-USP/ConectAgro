import { useState } from "react";

const BASE_CLASSES =
  "flex shrink-0 items-center justify-center overflow-hidden rounded-full " +
  "bg-stone-800 text-white uppercase";
const SIZE_CLASSES = {
  sm: "size-8 text-sm",
  md: "size-14 text-xl",
  lg: "size-20 text-3xl",
  xl: "size-40 text-6xl",
};
// o anel separa os avatares que ficam um sobre o outro
const RING_CLASSES = {
  sm: "ring-2 ring-white",
  md: "ring-4 ring-white sm:size-16",
  lg: "ring-4 ring-white",
  xl: "ring-4 ring-white",
};

interface AvatarProps {
  name: string;
  plain?: boolean;
  url?: string | null;
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
}

export function Avatar({
  name,
  plain = false,
  url = null,
  size = "md",
  className = "",
}: Readonly<AvatarProps>) {
  // guarda a url que falhou, para uma foto nova ser tentada
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const ring = plain ? "" : RING_CLASSES[size];
  const classes = [BASE_CLASSES, SIZE_CLASSES[size], ring, className].filter(Boolean).join(" ");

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
