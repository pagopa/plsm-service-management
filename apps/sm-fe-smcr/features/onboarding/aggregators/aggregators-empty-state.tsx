import { Building2 } from "lucide-react";
import type { ReactNode } from "react";

type Props = {
  action?: ReactNode;
};

export function AggregatorsEmptyState({ action }: Props) {
  return (
    <div className="bg-card flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-10 text-center">
      <Building2 className="text-muted-foreground size-9" aria-hidden="true" />
      <h2 className="text-[15px] font-semibold">
        Nessun ente aggregatore configurato
      </h2>
      <p className="text-muted-foreground max-w-md text-sm">
        Censisci il primo ente aggregatore per poter avviare il caricamento del
        CSV degli enti aggregati.
      </p>
      {action}
    </div>
  );
}
