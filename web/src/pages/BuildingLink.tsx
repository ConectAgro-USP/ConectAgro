import { type ReactNode, type SubmitEvent, useState } from "react";
import { Link } from "react-router";
import { updateBuyerLink } from "../api/profiles";
import { useAuth } from "../auth/AuthContext";
import { AuthLayout } from "../components/AuthLayout";
import { BuildingCard } from "../components/BuildingCard";
import { BuildingLinkFields } from "../components/BuildingLinkFields";
import { PrimaryButton, SecondaryButton } from "../components/Button";
import { FormError } from "../components/FormError";
import type { ButtonVariant } from "../components/buttonClasses";
import { homeLinkClasses } from "../components/linkClasses";
import { PAGE_TITLE_CLASSES } from "../components/PageTitle";
import { useAction } from "../hooks/useAction";
import { useBuildingLink } from "../hooks/useBuildingLink";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useFocusWithoutScroll } from "../hooks/useFocusWithoutScroll";
import { useLinkStatusRefresh } from "../hooks/useLinkStatusRefresh";

// página do app numa coluna estreita, o cabeçalho já mostra a logo
function LinkPage({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <main className="min-h-screen bg-stone-50 pb-16 text-stone-900">
      <div className="mx-auto max-w-lg px-4 sm:px-6">
        <h1 className={`pt-6 pb-8 text-center text-balance sm:pt-8 ${PAGE_TITLE_CLASSES}`}>
          {title}
        </h1>
        {children}
      </div>
    </main>
  );
}

// cada tela tem um botão verde e um branco, o link pode ser qualquer um
function BackHomeLink({ variant }: Readonly<{ variant: ButtonVariant }>) {
  return (
    <Link to="/" className={homeLinkClasses(variant)}>
      Voltar à página principal
    </Link>
  );
}

interface LinkRequestFormProps {
  intro: string;
  initialCnpj: string;
  // sem ele o formulário oferece a volta à página principal
  onCancel?: () => void;
  onSaved?: () => void;
}

function LinkRequestForm({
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
          <PrimaryButton disabled={pending}>Pedir vínculo</PrimaryButton>
          <BackHomeLink variant="secondary" />
        </div>
      )}
    </form>
  );
}

function SwitchBuilding({ onClose }: Readonly<{ onClose: () => void }>) {
  const titleId = useFocusWithoutScroll(true);

  return (
    <AuthLayout title="Trocar de prédio" titleId={titleId}>
      <LinkRequestForm
        intro="Escolha o novo prédio. O pedido atual sai e o síndico do novo prédio recebe o seu pedido."
        initialCnpj=""
        onCancel={onClose}
        onSaved={onClose}
      />
    </AuthLayout>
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
    <AuthLayout title="Aguardando aprovação">
      <div className="space-y-6">
        <p>
          Seu pedido de vínculo foi enviado ao síndico. Assim que for aprovado, você poderá
          usar o ConectAgro.
        </p>
        {building && <BuildingCard building={building} />}
        <div className="flex flex-col items-center gap-4">
          <SecondaryButton onClick={() => setSwitching(true)}>Trocar de prédio</SecondaryButton>
          <BackHomeLink variant="primary" />
        </div>
      </div>
    </AuthLayout>
  );
}

export function RejectedLink() {
  const { user } = useAuth();
  useDocumentTitle("Vínculo recusado");
  useLinkStatusRefresh();

  return (
    <LinkPage title="Vínculo recusado">
      <LinkRequestForm
        intro="O síndico recusou seu pedido. Confira os dados e peça de novo, ou escolha outro prédio."
        initialCnpj={user?.buyer?.apartment?.building_cnpj ?? ""}
      />
    </LinkPage>
  );
}
