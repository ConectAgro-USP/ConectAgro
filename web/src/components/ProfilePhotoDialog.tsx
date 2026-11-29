import { ImageIcon, Trash2Icon } from "lucide-react";
import { useEffect, useId, useState, type ChangeEvent, type MouseEvent } from "react";
import { removeProfilePicture, uploadProfilePicture, type ProfileRead } from "../api/profiles";
import { useAuth } from "../auth/AuthContext";
import { useAction } from "../hooks/useAction";
import { useFocusWithoutScroll } from "../hooks/useFocusWithoutScroll";
import { usePictureChoice, type PictureChoice } from "../hooks/usePictureChoice";
import { Avatar } from "./Avatar";
import { PrimaryButton, SecondaryButton } from "./Button";
import { FormError } from "./FormError";
import { CHOOSE_PICTURE_CLASSES } from "./products/PictureField";
import { AVATAR_EDGES } from "./products/shrinkPicture";

// no celular a janela sobe de baixo, como o painel Mais
const OVERLAY_CLASSES =
  "fixed inset-0 z-50 flex items-end justify-center bg-stone-900/40 sm:items-center sm:p-4";
const PANEL_CLASSES =
  "max-h-dvh w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-6 shadow-lg " +
  "pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:rounded-3xl sm:pb-6";

interface ProfilePhotoDialogProps {
  user: ProfileRead;
  onClose: () => void;
}

export function ProfilePhotoDialog({ user, onClose }: Readonly<ProfilePhotoDialogProps>) {
  const { saveProfile } = useAuth();
  const choice = usePictureChoice(AVATAR_EDGES);
  const { error, pending, run } = useAction();
  // a remoção vale até chegar outra foto escolhida
  const [removedAt, setRemovedAt] = useState<PictureChoice["chosen"] | undefined>(undefined);
  const removed = removedAt !== undefined && removedAt === choice.chosen;
  const preview = removed ? null : (choice.chosen?.preview ?? user.picture_url);
  const changed = removed ? user.picture_url !== null : choice.chosen !== null;
  const titleId = useId();
  const inputId = useFocusWithoutScroll(true);

  useEffect(() => {
    // enquanto salva a janela fica, para mostrar se a foto não foi
    if (pending) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [pending, onClose]);

  // só o clique no próprio fundo fecha, não o que cai na janela
  function closeOnBackdrop(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget && !pending) onClose();
  }

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // limpar deixa escolher de novo a mesma foto
    event.target.value = "";
    if (file) choice.choose(file);
  }

  function handleRemove() {
    setRemovedAt(choice.chosen);
    // o botão some, então o foco volta para a escolha
    document.getElementById(inputId)?.focus();
  }

  function savedPicture(): Promise<ProfileRead> {
    if (removed || !choice.chosen) return removeProfilePicture();
    return uploadProfilePicture(choice.chosen.blob);
  }

  function handleSave() {
    run(async () => {
      await saveProfile(savedPicture());
      onClose();
    });
  }

  return (
    <div // o Esc cobre o teclado // NOSONAR
      className={OVERLAY_CLASSES}
      onClick={closeOnBackdrop}
    >
      <div // padrão do painel Mais, escolhido na especificação // NOSONAR
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={PANEL_CLASSES}
      >
        <h2 id={titleId} className="text-2xl font-bold">
          Foto do perfil
        </h2>
        <Avatar name={user.name} url={preview} size="xl" plain className="mx-auto my-6" />
        <div className="flex flex-wrap justify-center gap-3">
          <div>
            <input
              id={inputId}
              type="file"
              accept="image/*"
              disabled={pending}
              onChange={handleFile}
              className="peer sr-only"
            />
            <label htmlFor={inputId} className={CHOOSE_PICTURE_CLASSES}>
              <ImageIcon aria-hidden="true" className="size-6 shrink-0" />
              Escolher foto
            </label>
          </div>
          {preview && (
            <SecondaryButton
              disabled={pending}
              onClick={handleRemove}
              className="inline-flex items-center gap-3"
            >
              <Trash2Icon aria-hidden="true" className="size-6 shrink-0" />
              Remover foto
            </SecondaryButton>
          )}
        </div>
        <div className="mt-4 space-y-2 text-center">
          <output className="block text-stone-600">
            {choice.preparing ? "Preparando a foto..." : ""}
          </output>
          <FormError message={choice.error} />
          <FormError message={error} />
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <SecondaryButton disabled={pending} onClick={onClose}>
            Cancelar
          </SecondaryButton>
          <PrimaryButton
            type="button"
            disabled={!changed || choice.preparing || pending}
            onClick={handleSave}
          >
            Salvar
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
}
