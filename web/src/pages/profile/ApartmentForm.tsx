import { useState, type SubmitEvent } from "react";
import { createApartment, emptyToNull, previewApartment } from "../../api/profiles";
import { useAuth } from "../../auth/AuthContext";
import { BuildingCard } from "../../components/BuildingCard";
import { LookupStatus } from "../../components/LookupStatus";
import { TextField } from "../../components/TextField";
import { useAction } from "../../hooks/useAction";
import { useBuildingLookup } from "../../hooks/useBuildingLookup";
import { CpfField } from "./CpfField";
import { PhoneFields, type Phones } from "./PhoneFields";
import { ProfileForm, type ProfileStepProps } from "./ProfileForm";

export function ApartmentForm({ onBack, transition, loginInstead }: Readonly<ProfileStepProps>) {
  const { saveProfile } = useAuth();
  const { error, pending, run } = useAction();
  const [phones, setPhones] = useState<Phones>({ cellphone: "", homephone: "" });
  const [cpf, setCpf] = useState("");
  const lookup = useBuildingLookup(previewApartment);
  // o CEP da CNPJá muitas vezes não tem coordenadas na BrasilAPI
  const [editedZipCode, setEditedZipCode] = useState<string | null>(null);
  const zipCode = editedZipCode ?? lookup.found?.zip_code ?? "";

  function handleCnpjChange(cnpj: string) {
    lookup.changeQuery(cnpj);
    setEditedZipCode(null);
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lookup.requireFound() === null) {
      return;
    }
    const apartment = {
      cpf,
      cellphone: phones.cellphone,
      homephone: emptyToNull(phones.homephone),
      building_cnpj: lookup.query,
      zip_code: zipCode,
    };
    run(() => saveProfile(createApartment(apartment)));
  }

  return (
    <ProfileForm
      title="Seu prédio"
      onSubmit={handleSubmit}
      onBack={onBack}
      transition={transition}
      loginInstead={loginInstead}
      error={error}
      pending={pending}
    >
      <PhoneFields phones={phones} onChange={setPhones} />
      <CpfField label="CPF do síndico" value={cpf} onChange={setCpf} />
      <TextField
        label="CNPJ do Prédio"
        value={lookup.query}
        onChange={(event) => handleCnpjChange(event.target.value)}
      />
      <LookupStatus searching={lookup.searching} error={lookup.error} />
      {lookup.found && (
        <>
          <BuildingCard building={lookup.found} />
          <TextField
            label="CEP do Prédio"
            inputMode="numeric"
            autoComplete="postal-code"
            value={zipCode}
            onChange={(event) => setEditedZipCode(event.target.value)}
          />
        </>
      )}
    </ProfileForm>
  );
}
