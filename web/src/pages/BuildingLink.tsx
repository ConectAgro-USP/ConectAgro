import { type ReactNode, type SubmitEvent, useState } from "react";
import { Link } from "react-router";
import { updateBuyerLink } from "../api/profiles";
import { useAuth } from "../auth/AuthContext";
import { BuildingCard } from "../components/BuildingCard";
import { BuildingLinkFields } from "../components/BuildingLinkFields";
import { PrimaryButton, SecondaryButton } from "../components/Button";
import { buttonClasses } from "../components/buttonClasses";
import { FormError } from "../components/FormError";
import { useAction } from "../hooks/useAction";
import { useBuildingLink } from "../hooks/useBuildingLink";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useFocusWithoutScroll } from "../hooks/useFocusWithoutScroll";
import { useLinkStatusRefresh } from "../hooks/useLinkStatusRefresh";

const HOME_LINK_CLASSES = `flex items-center ${buttonClasses("primary")}`;

interface LinkPageProps {
  title: string;
  // a tela que troca de conteúdo leva o foco ao título por este id
  titleId?: string;
  children: ReactNode;
}

// página do app numa coluna estreita, o cabeçalho já mostra a logo
function LinkPage({ title, titleId, children }: Readonly<LinkPageProps>) {
  return (
    <main className="min-h-screen bg-stone-50 pb-16 text-stone-900">
      <div className="mx-auto max-w-lg px-4 sm:px-6">
        <h1
          id={titleId}
          tabIndex={titleId ? -1 : undefined}
          className="pt-6 pb-8 text-center text-3xl font-extrabold text-balance sm:pt-8 sm:text-4xl"
        >
          {title}
        </h1>
        {children}
      </div>
    </main>
  );
}

function HomeLink() {
  return (
    <Link to="/" className={HOME_LINK_CLASSES}>
      Voltar à página principal
    </Link>
  );
}

interface LinkRequestFormProps {
  title: string;
  titleId?: string;
  intro: string;
  initialCnpj: string;
  // sem ele o formulário oferece a volta à página principal
  onCancel?: () => void;
  onSaved?: () => void;
}

function LinkRequestForm({
  title,
  titleId,
  intro,
  initialCnpj,
  onCancel,
  onSaved,
}: Readonly<LinkRequestFormProps>) {
  const { user, saveProfile } = useAuth();
  const { error, pending, run } = useAction();
  const buyer = user?.buyer;
  const link = useBuildingLink({
    cnpj: initialCnpj,
    block: buyer?.block ?? "",
    unit: buyer?.unit ?? "",
  });

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const buyerLink = link.readLink();
    if (buyerLink === null) {
      return;
    }
    run(async () => {
      await saveProfile(updateBuyerLink(buyerLink));
      onSaved?.();
    });
  }

  return (
    <LinkPage title={title} titleId={titleId}>
      <form onSubmit={handleSubmit} className="space-y-6">
        <p>{intro}</p>
        <BuildingLinkFields link={link} />
        <FormError message={error} />
        {onCancel ? (
          <div className="flex gap-3">
            <SecondaryButton disabled={pending} onClick={onCancel}>
              Cancelar
            </SecondaryButton>
            <PrimaryButton disabled={pending} className="flex-1">
              Pedir vínculo
            </PrimaryButton>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4">
            <PrimaryButton disabled={pending} className="w-full">
              Pedir vínculo
            </PrimaryButton>
            <HomeLink />
          </div>
        )}
      </form>
    </LinkPage>
  );
}

function SwitchBuilding({ onClose }: Readonly<{ onClose: () => void }>) {
  const titleId = useFocusWithoutScroll(true);

  return (
    <LinkRequestForm
      title="Trocar de prédio"
      titleId={titleId}
      intro="Escolha o novo prédio. O pedido atual sai e o síndico do novo prédio recebe o seu pedido."
      initialCnpj=""
      onCancel={onClose}
      onSaved={onClose}
    />
  );
}

export function PendingLink() {
  const { user } = useAuth();
  const [switching, setSwitching] = useState(false);
  const building = user?.buyer?.apartment;
  useDocumentTitle("Aguardando aprovação");
  useLinkStatusRefresh();

  if (switching) {
    return <SwitchBuilding onClose={() => setSwitching(false)} />;
  }

  return (
    <LinkPage title="Aguardando aprovação">
      <div className="space-y-6">
        <p>
          Seu pedido de vínculo foi enviado ao síndico. Assim que for aprovado, você poderá
          usar o ConectAgro.
        </p>
        {building && <BuildingCard building={building} />}
        <div className="flex flex-col items-center gap-4">
          <SecondaryButton onClick={() => setSwitching(true)}>Trocar de prédio</SecondaryButton>
          <HomeLink />
        </div>
      </div>
    </LinkPage>
  );
}

export function RejectedLink() {
  const { user } = useAuth();
  useDocumentTitle("Vínculo recusado");
  useLinkStatusRefresh();

  return (
    <LinkRequestForm
      title="Vínculo recusado"
      intro="O síndico recusou seu pedido. Confira os dados e peça de novo, ou escolha outro prédio."
      initialCnpj={user?.buyer?.apartment?.building_cnpj ?? ""}
    />
  );
}
