import { useLocation } from "react-router";

// mostra o endereço atual, para o teste conferir a query string
export function Address() {
  const location = useLocation();
  return <p data-testid="address">{`${location.pathname}${location.search}`}</p>;
}
