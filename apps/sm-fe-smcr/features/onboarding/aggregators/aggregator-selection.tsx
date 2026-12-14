"use client";

import { CheckCircle2Icon, XCircleIcon, type LucideIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import {
  type VerifyAggregatorErrorCode,
  type VerifyAggregatorResult,
  verifyAggregatorUniqueness,
} from "@/lib/actions/aggregators.action";
import clientLogger from "@/lib/logger/logger.client";
import type { AggregatorOption } from "@/lib/services/aggregators.service";
import { cn } from "@/lib/utils";

const errorMessages: Record<VerifyAggregatorErrorCode, string> = {
  operator_not_authorized:
    "Non hai i permessi per verificare gli enti aggregatori.",
  bad_request: "Ente aggregatore non valido.",
  aggregator_not_found:
    "Ente aggregatore non trovato: ricarica la pagina e riprova.",
  selfcare_error:
    "Verifica su Selfcare non riuscita: riprova tra qualche istante.",
  internal_error: "Errore interno durante la verifica dell'ente aggregatore.",
};

type Props = {
  aggregators: AggregatorOption[];
};

export function AggregatorSelection({ aggregators }: Props) {
  const [selectedId, setSelectedId] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [result, setResult] = useState<VerifyAggregatorResult | null>(null);

  const onSelect = async (value: string) => {
    setSelectedId(value);
    setResult(null);
    setIsVerifying(true);

    try {
      setResult(await verifyAggregatorUniqueness(Number(value)));
    } catch (error) {
      void clientLogger.error(
        { error, info: { metadata: { aggregatorId: value } } },
        "verifyAggregatorUniqueness - failed",
      );
      setResult({ ok: false, error: "internal_error" });
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <Card className="flex w-full max-w-2xl flex-col gap-4 p-6">
      <div className="flex flex-col gap-2">
        <Label htmlFor="aggregator-select">Ente aggregatore</Label>
        <Select
          value={selectedId}
          onValueChange={onSelect}
          disabled={isVerifying}
        >
          <SelectTrigger id="aggregator-select" className="w-full">
            <SelectValue placeholder="Seleziona un ente aggregatore" />
          </SelectTrigger>
          <SelectContent>
            {aggregators.map((aggregator) => (
              <SelectItem key={aggregator.id} value={String(aggregator.id)}>
                {aggregator.description}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isVerifying && (
        <div
          role="status"
          className="text-muted-foreground flex items-center gap-2 text-sm"
        >
          <Spinner />
          <span>Verifica dell&apos;ente su Selfcare in corso…</span>
        </div>
      )}

      {result && <UniquenessOutcome result={result} />}
    </Card>
  );
}

function UniquenessOutcome({ result }: { result: VerifyAggregatorResult }) {
  if (!result.ok) {
    return <Notice tone="error">{errorMessages[result.error]}</Notice>;
  }

  switch (result.status) {
    case "double_profile":
      return (
        <Notice tone="error">
          L&apos;ente risulta {result.institutionsCount} volte su Selfcare
          (doppio profilo). Per procedere con l&apos;increment contatta il team
          AR e fai applicare il runbook.
        </Notice>
      );
    case "not_on_selfcare":
      return (
        <Notice tone="error">
          L&apos;ente non è presente su Selfcare: non è possibile procedere con
          l&apos;increment.
        </Notice>
      );
    case "unique":
      return (
        <Notice tone="success">
          Ente presente una sola volta su Selfcare: puoi procedere con il
          caricamento del CSV.
        </Notice>
      );
  }
}

const noticeTones: Record<
  "success" | "error",
  { icon: LucideIcon; border: string; iconColor: string }
> = {
  success: {
    icon: CheckCircle2Icon,
    border: "border-l-green-600",
    iconColor: "text-green-600",
  },
  error: {
    icon: XCircleIcon,
    border: "border-l-red-600",
    iconColor: "text-red-600",
  },
};

function Notice({
  tone,
  children,
}: {
  tone: keyof typeof noticeTones;
  children: ReactNode;
}) {
  const { icon: Icon, border, iconColor } = noticeTones[tone];

  return (
    <div
      role={tone === "success" ? "status" : "alert"}
      className={cn(
        "flex items-start gap-3 rounded-md border border-l-4 px-4 py-3",
        border,
      )}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", iconColor)} />
      <p className="text-sm">{children}</p>
    </div>
  );
}
