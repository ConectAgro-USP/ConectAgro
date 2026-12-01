import type { LinkStatus, ProfileType } from "../api/profiles";

interface BuyerAccess {
  profileType: ProfileType | null;
  linkStatus: LinkStatus | null;
}

// o morador sem vínculo aprovado só navega, sem comprar nem avaliar
export function isUnlinkedResident({ profileType, linkStatus }: BuyerAccess): boolean {
  return profileType === "buyer" && linkStatus !== "APROVADO";
}

export function isApprovedResident({ profileType, linkStatus }: BuyerAccess): boolean {
  return profileType === "buyer" && linkStatus === "APROVADO";
}

// o síndico e o morador aprovado compram e avaliam pelo prédio
export function buysForBuilding(access: BuyerAccess): boolean {
  return access.profileType === "apartment" || isApprovedResident(access);
}
