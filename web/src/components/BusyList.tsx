import type { ReactNode } from "react";

interface BusyListProps {
  busy: boolean;
  children: ReactNode;
}

// a lista antiga fica mais clara na tela até a nova chegar
export function BusyList({ busy, children }: Readonly<BusyListProps>) {
  return (
    <div aria-busy={busy} className={busy ? "opacity-60" : undefined}>
      {children}
    </div>
  );
}
