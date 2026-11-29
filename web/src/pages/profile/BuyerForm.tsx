import { useState, type SubmitEvent } from "react";
import { useNavigate } from "react-router";
import { createBuyer, emptyToNull } from "../../api/profiles";
import { useAuth } from "../../auth/AuthContext";
import { BuildingLinkFields } from "../../components/BuildingLinkFields";
import { useAction } from "../../hooks/useAction";
import { useBuildingLink } from "../../hooks/useBuildingLink";
import { LINK_STATUS_PATH } from "../../restrictedPages";
import { CpfField } from "./CpfField";
import { PhoneFields, type Phones } from "./PhoneFields";
import { ProfileForm, type ProfileStepProps } from "./ProfileForm";

export function BuyerForm({ onBack, transition, loginInstead }: Readonly<ProfileStepProps>) {
  const { saveProfile } = useAuth();
  const navigate = useNavigate();
  const { error, pending, run } = useAction();
  const [phones, setPhones] = useState<Phones>({ cellphone: "", homephone: "" });
  const [cpf, setCpf] = useState("");
  const link = useBuildingLink({ cnpj: "", block: "", unit: "" });

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const buyerLink = link.readLink();
    if (buyerLink === null) {
      return;
    }
    const buyer = {
      cpf,
      cellphone: phones.cellphone,
      homephone: emptyToNull(phones.homephone),
      ...buyerLink,
    };
    // o morador acompanha dali o pedido de vínculo
    run(async () => {
      await saveProfile(createBuyer(buyer));
      await navigate(LINK_STATUS_PATH);
    });
  }

  return (
    <ProfileForm
      title="Seu apartamento"
      onSubmit={handleSubmit}
      onBack={onBack}
      transition={transition}
      loginInstead={loginInstead}
      error={error}
      pending={pending}
    >
      <PhoneFields phones={phones} onChange={setPhones} />
      <CpfField label="CPF" value={cpf} onChange={setCpf} />
      <BuildingLinkFields link={link} />
    </ProfileForm>
  );
}
