import { useAuth } from "../auth/AuthContext";
import { ProductSearch } from "./ProductSearch";

// só o visitante busca no cabeçalho, quem entrou busca no catálogo
export function HeaderSearch() {
  const { user } = useAuth();
  if (user) {
    return null;
  }
  return <ProductSearch />;
}
