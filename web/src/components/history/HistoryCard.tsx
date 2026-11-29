import { ChevronDownIcon } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import type { PurchaseItem, PurchaseStatus } from "../../api/history";
import { formatDate, formatDay, formatMoney, formatNames } from "../../format";
import { Avatar } from "../Avatar";
import { CARD_FOOTER, CARD_PANEL, CARD_SURFACE, CARD_TAB, CARD_TOGGLE } from "../surface";

const STATUS_CLASSES: Record<PurchaseStatus, string> = {
  "EM PROGRESSO": "bg-amber-700",
  ENTREGUE: "bg-lime-700",
  CANCELADA: "bg-stone-500",
};

interface HistoryCardProps {
  names: string[];
  // uma foto para cada nome, na mesma ordem, e null onde só há a inicial
  pictures?: (string | null)[];
  items: PurchaseItem[];
  status: PurchaseStatus;
  statusLabel: string;
  orderedAt: string;
  expectedOn: string;
  closedAt: string | null;
  total: string;
  actions?: ReactNode;
  titleId?: string;
  avatars?: boolean;
  children: ReactNode;
}

export function HistoryCard({
  names,
  pictures = [],
  items,
  status,
  statusLabel,
  orderedAt,
  expectedOn,
  closedAt,
  total,
  actions,
  titleId,
  avatars = true,
  children,
}: Readonly<HistoryCardProps>) {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  // dois agricultores da mesma compra podem ter o mesmo nome ou o mesmo produto
  const people = [...new Set(names)];
  const products = [...new Set(items.map((item) => item.product_name))];

  return (
    <li className={`relative ${CARD_SURFACE}`}>
      <p className={`${CARD_TAB} ${STATUS_CLASSES[status]}`}>{statusLabel}</p>
      <div className="px-6 pt-14 pb-6 sm:px-10 sm:pt-8">
        <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-4">
          <div className="flex min-w-0 flex-1 basis-64 items-center gap-5">
            {avatars && (
              <div className="flex -space-x-3">
                {people.map((name) => (
                  <Avatar key={name} name={name} url={pictures[names.indexOf(name)] ?? null} />
                ))}
              </div>
            )}
            <div>
              <h3 id={titleId} className="text-2xl sm:text-3xl">{formatNames(people)}</h3>
              <p className="line-clamp-2 text-stone-600">{formatNames(products)}</p>
            </div>
          </div>
          <dl className="text-lg sm:pt-8 sm:text-right">
            <div className="flex gap-2 sm:justify-end">
              <dt>Data do pedido:</dt>
              <dd className="tabular-nums">{formatDay(orderedAt)}</dd>
            </div>
            {status === "EM PROGRESSO" && (
              <div className="flex gap-2 sm:justify-end">
                <dt>Entrega prevista:</dt>
                <dd className="tabular-nums">{formatDate(expectedOn)}</dd>
              </div>
            )}
            {closedAt && (
              <div className="flex gap-2 sm:justify-end">
                <dt>{status === "CANCELADA" ? "Data do cancelamento:" : "Data de entrega:"}</dt>
                <dd className="tabular-nums">{formatDay(closedAt)}</dd>
              </div>
            )}
          </dl>
        </div>
        {actions}
      </div>
      <div className={`${CARD_FOOTER} px-6 py-4 sm:px-10`}>
        <div className="text-center">
          {/* pedido cancelado não tem valor a pagar, então a tela não mostra */}
          {status !== "CANCELADA" && (
            <p className="text-xl font-bold">
              {status === "EM PROGRESSO" ? "Valor combinado" : "Valor"}
              <span className="ml-2 tabular-nums">{formatMoney(total)}</span>
            </p>
          )}
          <button
            type="button"
            aria-expanded={open}
            aria-controls={detailsId}
            onClick={() => setOpen(!open)}
            className={CARD_TOGGLE}
          >
            {open ? "Ocultar detalhes" : "Ver detalhes"}
            <ChevronDownIcon aria-hidden="true" className={open ? "rotate-180" : ""} />
          </button>
        </div>
        {/* fica sempre no HTML para o botão ter para onde apontar */}
        <div id={detailsId} hidden={!open} className={CARD_PANEL}>
          {children}
        </div>
      </div>
    </li>
  );
}
