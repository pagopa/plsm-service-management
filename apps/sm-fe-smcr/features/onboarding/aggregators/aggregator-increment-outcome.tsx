import {
  CheckCircle2Icon,
  type LucideIcon,
  TriangleAlertIcon,
  XCircleIcon,
} from "lucide-react";

import { Card } from "@/components/ui/card";
import type {
  SubmitAggregatorIncrementErrorCode,
  SubmitAggregatorIncrementResult,
} from "@/lib/aggregators/increment";
import { cn } from "@/lib/utils";

const UNCERTAIN_OUTCOME =
  "L'increment potrebbe essere avvenuto comunque: non ripetere l'invio e verifica su Selfcare se gli enti risultano aggiunti.";

type SubmitError = {
  message: string;
  /** Esito non noto: l'utente non deve riprovare, va verificato su Selfcare. */
  uncertain?: boolean;
  /** Nessun ente inviato e l'anteprima non è più valida: si può rielaborare il CSV. */
  reparse?: boolean;
};

const submitErrors: Record<SubmitAggregatorIncrementErrorCode, SubmitError> = {
  UNAUTHORIZED: {
    message:
      "Sessione scaduta, nessun ente inviato: ricarica la pagina, accedi di nuovo e rielabora il CSV.",
  },
  FORBIDDEN: {
    message: "Non hai i permessi per inviare gli enti aggregati a Selfcare.",
  },
  INVALID_REQUEST: {
    message:
      "Dati di invio non validi, nessun ente inviato: rielabora il CSV e riprova.",
    reparse: true,
  },
  CONFIRMATION_EXPIRED: {
    message:
      "Anteprima scaduta (vale 15 minuti), nessun ente inviato: rielabora il CSV e conferma di nuovo l'invio.",
    reparse: true,
  },
  CONFIRMATION_INVALID: {
    message:
      "I dati non corrispondono all'anteprima, nessun ente inviato: rielabora il CSV e conferma di nuovo l'invio.",
    reparse: true,
  },
  SUBMISSION_IN_PROGRESS: {
    message:
      "Un invio di questi enti è già in corso: attendi qualche minuto e verificane l'esito su Selfcare.",
  },
  ALREADY_SUBMITTED: {
    message:
      "Questi enti aggregati sono già stati inviati a Selfcare: non serve un nuovo invio.",
  },
  SUBMISSION_OUTCOME_UNKNOWN: {
    message:
      "Un invio precedente di questi enti ha esito incerto: va verificato su Selfcare e sbloccato dal supporto tecnico prima di un nuovo invio.",
  },
  CONFIGURATION_ERROR: {
    message:
      "Servizio enti aggregatori non configurato, nessun ente inviato: contatta il supporto tecnico.",
  },
  AGGREGATOR_FN_REJECTED: {
    message:
      "Il servizio di elaborazione ha rifiutato la richiesta, nessun ente inviato: contatta il supporto tecnico.",
  },
  SELC_INCREMENT_FAILED: {
    message:
      "Selfcare ha rifiutato l'increment, nessun ente aggiunto: contatta il supporto tecnico.",
  },
  SELC_INCREMENT_TIMEOUT: {
    message: "Selfcare non ha risposto in tempo.",
    uncertain: true,
  },
  AGGREGATOR_FN_OUTCOME_UNKNOWN: {
    message:
      "Il servizio di elaborazione non ha confermato l'esito dell'invio.",
    uncertain: true,
  },
  INTERNAL_ERROR: {
    message: "Errore interno durante l'invio.",
    uncertain: true,
  },
  NETWORK_ERROR: {
    message: "La connessione si è interrotta durante l'invio.",
    uncertain: true,
  },
};

function toSubmitError(
  result: Extract<SubmitAggregatorIncrementResult, { ok: false }>,
): SubmitError {
  const { error, selfcareStatus } = result;
  // Un 4xx di Selfcare è un rifiuto certo; un 5xx non dice se l'increment è
  // stato applicato.
  if (
    error === "SELC_INCREMENT_FAILED" &&
    !(selfcareStatus && selfcareStatus >= 400 && selfcareStatus < 500)
  ) {
    return { message: "Selfcare ha risposto con un errore.", uncertain: true };
  }
  return submitErrors[error];
}

/** True se l'invio è fallito senza effetti e basta rielaborare il CSV per riprovare. */
export function canReparse(result: SubmitAggregatorIncrementResult) {
  return !result.ok && toSubmitError(result).reparse === true;
}

export function formatAggregates(count: number) {
  return count === 1 ? "1 ente aggregato" : `${count} enti aggregati`;
}

const outcomeTones: Record<
  "success" | "uncertain" | "error",
  { icon: LucideIcon; className: string }
> = {
  success: {
    icon: CheckCircle2Icon,
    className: "bg-green-600/10 text-green-600",
  },
  uncertain: {
    icon: TriangleAlertIcon,
    className: "bg-amber-500/10 text-amber-600",
  },
  error: { icon: XCircleIcon, className: "bg-red-600/10 text-red-600" },
};

type OutcomeView = {
  tone: keyof typeof outcomeTones;
  title: string;
  message: string;
};

function toOutcomeView(result: SubmitAggregatorIncrementResult): OutcomeView {
  if (result.ok) {
    const { status, aggregates } = result.data;
    const plural = aggregates !== 1;

    return status === "SENT"
      ? {
          tone: "success",
          title: "Invio completato",
          message: `${formatAggregates(aggregates)} ${plural ? "inviati" : "inviato"} a Selfcare.`,
        }
      : {
          tone: "success",
          title: "Invio simulato",
          message: `Modalità mock, nessuna chiamata a Selfcare: ${formatAggregates(aggregates)} ${plural ? "elaborati" : "elaborato"}.`,
        };
  }

  const { message, uncertain } = toSubmitError(result);

  return uncertain
    ? { tone: "uncertain", title: "Esito dell'invio non confermato", message }
    : { tone: "error", title: "Invio non eseguito", message };
}

export function AggregatorIncrementOutcome({
  result,
}: {
  result: SubmitAggregatorIncrementResult;
}) {
  const { tone, title, message } = toOutcomeView(result);
  const { icon: Icon, className } = outcomeTones[tone];

  return (
    <Card className="flex w-full flex-col items-center gap-4 px-6 py-10 text-center">
      <span
        className={cn(
          "flex size-12 items-center justify-center rounded-full",
          className,
        )}
      >
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <div className="flex max-w-xl flex-col gap-2">
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="text-muted-foreground text-sm">{message}</p>
        {tone === "uncertain" && (
          <p className="text-sm font-medium">{UNCERTAIN_OUTCOME}</p>
        )}
      </div>
    </Card>
  );
}
