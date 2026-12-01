import { CameraIcon } from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router";
import type { BuyerRead, LinkStatus, ProfileRead } from "../api/profiles";
import { LINK_STATUS_PATH } from "../restrictedPages";
import { Avatar } from "./Avatar";
import { ProfilePhotoDialog } from "./ProfilePhotoDialog";

const LINK_LABELS: Record<LinkStatus, string> = {
  APROVADO: "Morador Verificado",
  PENDENTE: "Morador aguardando aprovação",
  RECUSADO: "Morador com vínculo recusado",
};
const LINK_BADGE_CLASSES: Record<LinkStatus, string> = {
  APROVADO: "bg-lime-100 text-lime-900",
  PENDENTE: "bg-amber-100 text-amber-900",
  RECUSADO: "bg-red-100 text-red-900",
};
const PHOTO_BUTTON_CLASSES =
  "relative shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 " +
  "focus-visible:outline-lime-800";
const LINK_CLASSES =
  "rounded-sm font-bold text-lime-800 underline underline-offset-4 hover:text-lime-900 " +
  "focus-visible:outline-2 focus-visible:outline-lime-800";

function residence(buyer: BuyerRead): string {
  const parts: string[] = [];
  if (buyer.apartment) {
    parts.push(buyer.apartment.building_name);
  }
  if (buyer.block) {
    parts.push(`Bloco ${buyer.block}`);
  }
  parts.push(buyer.unit);
  return parts.join(", ");
}

function place(user: ProfileRead): string | null {
  if (user.buyer) {
    return residence(user.buyer);
  }
  if (user.apartment) {
    return user.apartment.building_name;
  }
  if (user.farmer) {
    return user.farmer.farm_name;
  }
  return null;
}

function ProfileKind({ user }: Readonly<{ user: ProfileRead }>) {
  if (user.buyer) {
    const status = user.buyer.link_status;
    return (
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className={`rounded-full px-3 py-0.5 font-bold ${LINK_BADGE_CLASSES[status]}`}>
          {LINK_LABELS[status]}
        </span>
        {status !== "APROVADO" && (
          <Link to={LINK_STATUS_PATH} className={LINK_CLASSES}>
            Ver pedido
          </Link>
        )}
      </div>
    );
  }
  if (user.apartment) {
    return <p className="text-stone-600">Síndico</p>;
  }
  if (user.farmer) {
    return <p className="text-stone-600">Agricultor</p>;
  }
  return null;
}

export function ProfileCard({ user }: Readonly<{ user: ProfileRead }>) {
  const [choosingPhoto, setChoosingPhoto] = useState(false);
  const photoButton = useRef<HTMLButtonElement>(null);
  const userPlace = place(user);

  function closePhoto() {
    setChoosingPhoto(false);
    photoButton.current?.focus();
  }

  return (
    <div className="flex items-center gap-4 rounded-lg bg-stone-200 p-4 sm:gap-6 sm:p-6">
      <button
        ref={photoButton}
        type="button"
        aria-label="Alterar foto do perfil"
        onClick={() => setChoosingPhoto(true)}
        className={PHOTO_BUTTON_CLASSES}
      >
        <Avatar name={user.name} url={user.picture_url} size="lg" plain />
        <span
          aria-hidden="true"
          className={
            "absolute -right-1 -bottom-1 flex size-8 items-center justify-center rounded-full " +
            "border border-stone-300 bg-white text-stone-800"
          }
        >
          <CameraIcon className="size-4" />
        </span>
      </button>
      <div className="min-w-0">
        <p className="text-2xl font-bold break-words">{user.name}</p>
        {userPlace && <p className="text-stone-600">{userPlace}</p>}
        <ProfileKind user={user} />
      </div>
      {choosingPhoto && <ProfilePhotoDialog user={user} onClose={closePhoto} />}
    </div>
  );
}
