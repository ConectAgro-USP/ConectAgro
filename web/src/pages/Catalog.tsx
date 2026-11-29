import { useSearchParams } from "react-router";
import {
  catalogQueryOf,
  listCatalog,
  type CatalogFilters,
  type CatalogProduct,
} from "../api/products";
import { useAuth, type AuthContextValue } from "../auth/AuthContext";
import { buysForBuilding } from "../auth/buyerAccess";
import { SecondaryButton } from "../components/Button";
import { FormError } from "../components/FormError";
import { PAGE_TITLE_CLASSES } from "../components/PageTitle";
import { ProductSearch } from "../components/ProductSearch";
import { ShowMore } from "../components/ShowMore";
import { ProductRow } from "../components/farmers/ProductRow";
import { formatCount } from "../format";
import { useInterestLookup } from "../hooks/useInterestLookup";
import { usePages } from "../hooks/usePages";
import { CatalogControls } from "./catalog/CatalogControls";
import { catalogFiltersOf, clearFilters, hasFilters } from "./catalog/catalogParams";
import { FilterChips } from "./catalog/FilterChips";

function buildingOf(auth: AuthContextValue): string | null {
  if (!buysForBuilding(auth)) return null;
  if (auth.profileType === "apartment") return auth.user?.apartment?.building_name ?? null;
  return auth.user?.buyer?.apartment?.building_name ?? null;
}

function sellerOf(product: CatalogProduct): string {
  const names = [product.farmer_short_name, product.farmer_farm_name].filter(Boolean);
  return names.join(", ") || "Agricultor";
}

// a busca vai como texto, que o usePages compara pelo valor
function loadCatalogPage(search: string, page: number) {
  return listCatalog(catalogFiltersOf(new URLSearchParams(search)), page);
}

function emptyMessage(filters: CatalogFilters): string {
  const others = filters.expirationFrom !== "" || filters.minQuantity !== null;
  if (filters.q === "") {
    return "Nenhum produto encontrado com esses filtros.";
  }
  const found = `Nenhum produto encontrado para “${filters.q}”`;
  if (others) {
    return `${found} com esses filtros.`;
  }
  return `${found}. Confira a escrita ou busque outra palavra.`;
}

export function Catalog() {
  const [params, setParams] = useSearchParams();
  const filters = catalogFiltersOf(params);
  const search = catalogQueryOf(filters).toString();
  const products = usePages(loadCatalogPage, search, { keyOf: (product) => product.public_id });
  const interests = useInterestLookup();
  const auth = useAuth();
  const building = buildingOf(auth);
  // voltar ou buscar troca o endereço, e a lista segue
  if (products.search !== search) {
    products.changeSearch(search);
  }
  const ready = !products.loading && products.error === "";
  const empty = ready && products.items.length === 0;
  const filtered = hasFilters(filters);

  function changeFilters(next: CatalogFilters) {
    setParams(catalogQueryOf(next));
  }

  return (
    <main className="min-h-screen bg-stone-50 pb-16 text-stone-900">
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h1 className={`wrap-anywhere ${PAGE_TITLE_CLASSES}`}>
            {filters.q ? `Resultados para “${filters.q}”` : "Produtos disponíveis"}
          </h1>
          {products.lastPage && (
            <p className="text-lg text-stone-700">
              {formatCount(products.lastPage.total, "produto", "produtos")}
            </p>
          )}
        </div>
        {building && (
          <p title={building} className="mt-1 truncate text-lg text-stone-700">
            Comprando para <span className="font-bold">{building}</span>
          </p>
        )}
        <div className="lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start lg:gap-8">
          <aside
            aria-label="Busca e filtros"
            className={
              "flex flex-col gap-4 pt-5 lg:sticky lg:top-4 lg:-mx-2 lg:max-h-[calc(100vh-2rem)] " +
              "lg:overflow-y-auto lg:px-2 lg:pt-6 lg:pb-2"
            }
          >
            {/* o visitante busca no cabeçalho a partir de 1024 px */}
            <ProductSearch className={auth.user ? "" : "lg:hidden"} />
            <CatalogControls filters={filters} onChange={changeFilters} />
          </aside>
          <div className="min-w-0">
            <FilterChips filters={filters} onChange={changeFilters} />
            {products.items.length > 0 && (
              <ul className="mt-6 space-y-4">
                {products.items.map((product) => (
                  <ProductRow
                    key={product.public_id}
                    product={product}
                    interest={interests.get(product.public_id)}
                    seller={sellerOf(product)}
                    rating={{
                      average: product.farmer_average_rating,
                      count: product.farmer_reviews_count,
                    }}
                  />
                ))}
              </ul>
            )}
            {empty && !filtered && <p className="mt-6 text-lg">Nenhum produto disponível agora.</p>}
            {empty && filtered && (
              <div className="flex flex-col items-center gap-6 pt-12 text-center text-xl">
                <p className="max-w-xl wrap-anywhere">{emptyMessage(filters)}</p>
                <SecondaryButton onClick={() => changeFilters(clearFilters(filters))}>
                  Limpar filtros
                </SecondaryButton>
              </div>
            )}
            <div className="flex flex-col items-center gap-3 pt-6">
              <output className="text-stone-600">
                {products.loading ? "Carregando os produtos..." : ""}
              </output>
              <FormError message={products.error} />
              {products.error && (
                <SecondaryButton onClick={products.retry}>Tentar de novo</SecondaryButton>
              )}
              <ShowMore list={products} label="Mostrar mais produtos" />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
