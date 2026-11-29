import { Navigate } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { PendingLink, RejectedLink } from "./BuildingLink";
import { NotFound } from "./NotFound";

// o pedido de vínculo do morador, que some quando o síndico aprova
export function LinkStatusPage() {
  const { profileType, linkStatus } = useAuth();

  if (profileType !== "buyer") return <NotFound />;
  if (linkStatus === "PENDENTE") return <PendingLink />;
  if (linkStatus === "RECUSADO") return <RejectedLink />;
  return <Navigate to="/" replace />;
}
