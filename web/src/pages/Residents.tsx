import type { LinkStatus } from "../api/profiles";
import { approveResident, rejectResident, type Resident } from "../api/residents";
import { SecondaryButton } from "../components/Button";
import { FormError } from "../components/FormError";
import { PageTitle } from "../components/PageTitle";
import { ResidentCard } from "../components/ResidentCard";
import { ShowMore } from "../components/ShowMore";
import { ToggleGroup } from "../components/ToggleGroup";
import { useAction } from "../hooks/useAction";
import { useResidents } from "../hooks/useResidents";

// cada situação tem o nome do botão e as frases para nenhum, um e vários moradores
const SITUATIONS: Record<LinkStatus, { tab: string; none: string; one: string; many: string }> = {
  PENDENTE: {
    tab: "Pedidos",
    none: "Nenhum pedido esperando resposta",
    one: "1 pedido esperando sua resposta",
    many: "pedidos esperando sua resposta",
  },
  APROVADO: {
    tab: "Aprovados",
    none: "Nenhum morador aprovado",
    one: "1 morador aprovado",
    many: "moradores aprovados",
  },
  RECUSADO: {
    tab: "Recusados",
    none: "Nenhum pedido recusado",
    one: "1 pedido recusado",
    many: "pedidos recusados",
  },
};
const TABS = (Object.keys(SITUATIONS) as LinkStatus[]).map((status) => ({
  value: status,
  label: SITUATIONS[status].tab,
}));

function summarize(status: LinkStatus, count: number): string {
  const { none, one, many } = SITUATIONS[status];
  if (count === 0) {
    return none;
  }
  if (count === 1) {
    return one;
  }
  return `${count} ${many}`;
}

export function Residents() {
  const list = useResidents();
  const answer = useAction();
  const residents = list.residents ?? [];

  function changeStatus(status: LinkStatus) {
    // o aviso de uma resposta que falhou não vale para a outra lista
    answer.setError("");
    list.changeStatus(status);
  }

  function send(
    resident: Resident,
    review: (publicId: string) => Promise<Resident>,
    linkStatus: LinkStatus,
  ) {
    answer.run(async () => {
      try {
        await review(resident.public_id);
      } catch (answerError) {
        // o pedido pode ter mudado ou a sessão acabado, a lista nova mostra o que vale
        list.restart();
        throw answerError;
      }
      list.markAnswered(resident, linkStatus);
    });
  }

  return (
    <main className="min-h-screen bg-stone-50 pb-16 text-stone-900">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <PageTitle title="Moradores" />
        <ToggleGroup
          label="Situação dos moradores"
          hideLabel
          options={TABS}
          value={list.status}
          disabled={answer.pending}
          onChange={changeStatus}
          className="mt-6"
        />
        {/* fica sempre no HTML para o leitor de tela anunciar a mudança */}
        <output className="mt-4 block text-lg text-stone-600">
          {list.loading ? "Carregando..." : ""}
        </output>
        {list.residents && (
          <p className="text-lg text-stone-600">{summarize(list.status, list.count)}</p>
        )}
        {list.status === "PENDENTE" && list.residents?.length === 0 && (
          <p className="mt-2 text-lg text-stone-600">
            Quando um morador pedir para entrar no prédio, o pedido aparece aqui.
          </p>
        )}
        <div className="mt-4 space-y-4">
          {/* sem rede a resposta e a lista falham juntas, e um aviso só basta */}
          <FormError message={list.error || answer.error} />
          {list.error && <SecondaryButton onClick={list.retry}>Tentar de novo</SecondaryButton>}
        </div>
        {residents.length > 0 && (
          <ul className="space-y-4 pt-4">
            {residents.map((resident) => (
              <ResidentCard
                key={resident.public_id}
                resident={resident}
                listStatus={list.status}
                disabled={answer.pending || list.loading}
                onApprove={() => send(resident, approveResident, "APROVADO")}
                onReject={() => send(resident, rejectResident, "RECUSADO")}
              />
            ))}
          </ul>
        )}
        <div className="flex justify-center pt-6 empty:hidden">
          <ShowMore list={list} label="Mostrar mais moradores" />
        </div>
      </div>
    </main>
  );
}
