import { useSearchParams } from "react-router";
import {
  catalogQueryOf,
  listCatalog,
  type CatalogFilters,
  type CatalogProduct,
} from "../api/products";
import { useAuth, type AuthContextValue } from "../auth/AuthContext";
import { buysForBuilding } from "../auth/buyerAccess";
import { BusyList } from "../components/BusyList";
import { SecondaryButton } from "../components/Button";
import { FILTER_COLUMN, FILTER_LAYOUT, LIST_TITLE } from "../components/filterColumn";
import { FormError } from "../components/FormError";
import { PAGE_TITLE_CLASSES } from "../components/PageTitle";
import { ProductSearch } from "../components/ProductSearch";
import { ShowMore } from "../components/ShowMore";
import { ProductRow } from "../components/farmers/ProductRow";
import { formatCount } from "../format";
import { useInterestLookup } from "../hooks/useInterestLookup";
import { usePages } from "../hooks/usePages";
import { useSameLine } from "../hooks/useSameLine";
import { useTracked } from "../hooks/useTracked";
import { CatalogControls } from "./catalog/CatalogControls";
import { catalogFiltersOf, clearFilters, hasFilters } from "./catalog/catalogParams";
import { FilterChips } from "./catalog/FilterChips";
import { VisitorWelcome } from "./catalog/VisitorWelcome";

function buildingOf(auth: AuthContextValue): string | null {
  if (!buysForBuilding(auth)) return null;
  if (auth.profileType === "apartment") return auth.user?.apartment?.building_name ?? null;
  return auth.user?.buyer?.apartment?.building_name ?? null;
}

// a coluna desce a altura de um título de uma linha, mude junto com o título
function columnOffset(building: string | null): string {
  return building ? "lg:mt-18" : "lg:mt-10";
}

const COUNT_CLASSES = "text-lg text-stone-700";

// sem largura, a contagem escondida não desce sob um título mais longo
function countClasses(stale: boolean, besideTitle: boolean): string {
  if (!stale) return COUNT_CLASSES;
  if (!besideTitle) return `invisible ${COUNT_CLASSES}`;
  return `invisible w-0 overflow-hidden whitespace-nowrap ${COUNT_CLASSES}`;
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
  const products = usePages(loadCatalogPage, search, {
    keepPrevious: true,
    keyOf: (product) => product.public_id,
  });
  // a última contagem guarda o lugar, escondida, até a nova chegar
  const [total] = useTracked(products.received, products.lastPage?.total);
  // a busca que falhou tira a lista, e a contagem também não vale para ela
  const staleTotal = products.replacing || products.lastPage === undefined;
  const [countRef, countBesideTitle] = useSameLine<HTMLParagraphElement>(!staleTotal);
  // a lista nova recria as linhas, e a rolagem não segue a que mudou de lugar
  const [shownSearch] = useTracked(products.received, products.search);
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
      {!auth.user && !filters.q && <VisitorWelcome />}
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8">
        <div className={`${FILTER_LAYOUT} lg:grid-rows-[auto_1fr]`}>
          <div className={LIST_TITLE}>
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <h1 className={`wrap-anywhere ${PAGE_TITLE_CLASSES}`}>
                {filters.q ? `Resultados para “${filters.q}”` : "Produtos disponíveis"}
              </h1>
              {total !== null && (
                <p
                  ref={countRef}
                  aria-hidden={staleTotal ? "true" : undefined}
                  className={countClasses(staleTotal, countBesideTitle)}
                >
                  {formatCount(total, "produto", "produtos")}
                </p>
              )}
            </div>
            {building && (
              <p title={building} className="mt-1 truncate text-lg text-stone-700">
                Comprando para <span className="font-bold">{building}</span>
              </p>
            )}
          </div>
          <aside
            aria-label="Busca e filtros"
            className={`${FILTER_COLUMN} lg:row-start-1 lg:row-span-2 ${columnOffset(building)}`}
          >
            {/* o visitante busca no cabeçalho a partir de 1024 px */}
            <ProductSearch className={auth.user ? "" : "lg:hidden"} />
            <CatalogControls filters={filters} onChange={changeFilters} />
          </aside>
          <div className="min-w-0 lg:col-start-2 lg:row-start-2">
            <FilterChips filters={filters} onChange={changeFilters} />
            <BusyList busy={products.replacing}>
              {products.items.length > 0 && (
                <ul key={shownSearch} className="mt-6 space-y-4">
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
            </BusyList>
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
