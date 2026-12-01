import { useSearchParams } from "react-router";
import { DISTANCES, searchNearbyFarmers, type FarmerFilters } from "../api/farmers";
import { BusyList } from "../components/BusyList";
import { SecondaryButton } from "../components/Button";
import { FarmerCard } from "../components/farmers/FarmerCard";
import { FILTER_COLUMN, FILTER_LAYOUT, LIST_TITLE } from "../components/filterColumn";
import { FormError } from "../components/FormError";
import { PageTitle } from "../components/PageTitle";
import { ShowMore } from "../components/ShowMore";
import { formatCount } from "../format";
import { useInterestLookup } from "../hooks/useInterestLookup";
import { usePages } from "../hooks/usePages";
import { useTracked } from "../hooks/useTracked";
import { FarmerControls } from "./farmers/FarmerControls";
import { farmerFiltersOf, farmerParamsOf } from "./farmers/farmerParams";

// o prédio sem o CEP no mapa não tem de onde medir a distância
const NO_BUILDING_POINT = 409;

const TOTAL_CLASSES = "pt-6 text-lg text-stone-600";

// a busca vai como texto, que o usePages compara pelo valor
function loadFarmersPage(search: string, page: number) {
  return searchNearbyFarmers(farmerFiltersOf(new URLSearchParams(search)), page);
}

function totalText(total: number, filters: FarmerFilters): string {
  const count = formatCount(total, "agricultor", "agricultores");
  if (filters.distance === null) {
    return `${count} ${total === 1 ? "encontrado" : "encontrados"}`;
  }
  return `${count} a até ${filters.distance} km do seu prédio`;
}

function emptyText(filters: FarmerFilters): string {
  const where =
    filters.distance === null ? "encontrado" : `a até ${filters.distance} km do seu prédio`;
  const filtered = filters.name !== "" || filters.products.length > 0;
  return `Nenhum agricultor ${where}${filtered ? " com esses filtros" : ""}`;
}

function loadingText(filters: FarmerFilters): string {
  const measures = filters.distance !== null || filters.sort === "distance";
  return measures ? "Calculando as distâncias..." : "Procurando os agricultores...";
}

export function NearbyFarmers() {
  const [params, setParams] = useSearchParams();
  const filters = farmerFiltersOf(params);
  const search = farmerParamsOf(filters).toString();
  const farmers = usePages(loadFarmersPage, search, {
    keepPrevious: true,
    keyOf: (farmer) => farmer.public_id,
  });
  const interests = useInterestLookup();
  // voltar ou abrir um link troca o endereço, e a lista segue
  if (farmers.search !== search) {
    farmers.changeSearch(search);
  }
  const { distance } = filters;
  const { lastPage, replacing } = farmers;
  const total = lastPage?.total ?? 0;
  // a lista nova recria as linhas, e a rolagem não segue a que mudou de lugar
  const [shownSearch] = useTracked(farmers.received, farmers.search);
  // o total fica com as palavras da busca dele até o novo chegar
  const shownFilters = farmerFiltersOf(new URLSearchParams(shownSearch ?? search));
  const empty = !farmers.loading && farmers.error === "" && farmers.items.length === 0;
  const largerDistance = DISTANCES.find((option) => distance !== null && option > distance);
  const filtered = filters.name !== "" || filters.products.length > 0;
  const noBuildingPoint = farmers.errorStatus === NO_BUILDING_POINT;

  function changeFilters(next: FarmerFilters) {
    const nextSearch = farmerParamsOf(next);
    if (nextSearch.toString() !== search) setParams(nextSearch);
  }

  return (
    <main className="min-h-screen bg-stone-50 pb-16 text-stone-900">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className={FILTER_LAYOUT}>
          <PageTitle title="Agricultores" className={LIST_TITLE} />
          <aside aria-label="Filtros" className={FILTER_COLUMN}>
            <FarmerControls filters={filters} onChange={changeFilters} />
            {/* a BrasilAPI dá só o centro da cidade para muitos CEPs */}
            <p className="text-stone-600">
              Distância em linha reta entre o centro da sua cidade e o centro da cidade do agricultor, aproximada.
            </p>
          </aside>
          <div className="min-w-0">
            {total > 0 && (
              <p
                aria-hidden={replacing ? "true" : undefined}
                className={replacing ? `invisible ${TOTAL_CLASSES}` : TOTAL_CLASSES}
              >
                {totalText(total, shownFilters)}
              </p>
            )}
            <BusyList busy={replacing}>
              {farmers.items.length > 0 && (
                <ul key={shownSearch} className="space-y-4 pt-4">
                  {farmers.items.map((farmer) => (
                    <FarmerCard key={farmer.public_id} farmer={farmer} interests={interests} />
                  ))}
                </ul>
              )}
            </BusyList>
            {empty && (
              <div className="flex flex-col items-center gap-6 pt-12 text-center text-xl">
                <p>{emptyText(filters)}</p>
                {largerDistance !== undefined && (
                  <SecondaryButton
                    onClick={() => changeFilters({ ...filters, distance: largerDistance })}
                  >
                    Procurar até {largerDistance} km
                  </SecondaryButton>
                )}
                {distance === DISTANCES.at(-1) && (
                  <SecondaryButton onClick={() => changeFilters({ ...filters, distance: null })}>
                    Procurar em qualquer distância
                  </SecondaryButton>
                )}
                {filtered && (
                  <SecondaryButton
                    onClick={() => changeFilters({ ...filters, name: "", products: [] })}
                  >
                    Limpar filtros
                  </SecondaryButton>
                )}
              </div>
            )}
            <div className="flex flex-col items-center gap-4 pt-10">
              <output className="text-lg text-stone-600">
                {farmers.loading ? loadingText(filters) : ""}
              </output>
              <FormError message={farmers.error} />
              {noBuildingPoint && (
                <SecondaryButton
                  onClick={() => changeFilters({ ...filters, distance: null, sort: "reputation" })}
                >
                  Ver agricultores sem a distância
                </SecondaryButton>
              )}
              {farmers.error && !noBuildingPoint && (
                <SecondaryButton onClick={farmers.retry}>Tentar de novo</SecondaryButton>
              )}
              <ShowMore list={farmers} label="Mostrar mais agricultores" />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
