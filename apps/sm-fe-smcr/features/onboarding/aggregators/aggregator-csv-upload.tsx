"use client";

import {
  FileTextIcon,
  FileUpIcon,
  SendIcon,
  UploadIcon,
  XIcon,
} from "lucide-react";
import { useRef, useState } from "react";
import { type FileRejection, useDropzone } from "react-dropzone";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import {
  CSV_COLUMN_IPA,
  CSV_COLUMNS,
  type IncrementStats,
  type InvalidRow,
  MAX_CSV_BYTES,
  parseAggregatorIncrement,
  type ParseAggregatorIncrementErrorCode,
  type ParseAggregatorIncrementResult,
  submitAggregatorIncrement,
  type SubmitAggregatorIncrementErrorCode,
  type SubmitAggregatorIncrementResult,
} from "@/lib/aggregators/increment";
import clientLogger from "@/lib/logger/logger.client";
import { cn } from "@/lib/utils";

import { AggregatorPayloadPreview } from "./aggregator-payload-preview";
import { Notice } from "./notice";

const rejectionMessages: Record<string, string> = {
  "file-invalid-type": "Formato non supportato: carica un file .csv.",
  "file-too-large": "Il file supera il limite di 5 MB.",
  "file-too-small": "Il file è vuoto.",
  "too-many-files": "Carica un solo file alla volta.",
};

const parseErrorMessages: Record<ParseAggregatorIncrementErrorCode, string> = {
  INVALID_CSV_STRUCTURE:
    "Il file CSV è vuoto o non è leggibile: controlla che sia un CSV in UTF-8 con l'intestazione nella prima riga.",
  NO_VALID_ROWS:
    "Nessuna riga valida nel file: correggi le righe indicate e ricarica il CSV.",
  INVALID_REQUEST:
    "Dati non validi: verifica l'anagrafica dell'ente aggregatore e riprova.",
  FILE_TOO_LARGE: "Il file supera il limite di 5 MB.",
  DOUBLE_PROFILE_RUNBOOK_REQUIRED:
    "L'ente risulta con doppio profilo: contatta il team AR per applicare il runbook prima dell'increment.",
  UNAUTHORIZED:
    "Sessione scaduta: ricarica la pagina ed effettua di nuovo l'accesso.",
  FORBIDDEN: "Non hai i permessi per caricare il CSV degli enti aggregati.",
  AGGREGATOR_NOT_FOUND:
    "Ente aggregatore non trovato: ricarica la pagina e riprova.",
  AGGREGATOR_NOT_ON_SELFCARE:
    "L'ente aggregatore non risulta su Selfcare: non è possibile procedere con l'increment.",
  SELFCARE_CHECK_FAILED:
    "Verifica dell'ente su Selfcare non riuscita: riprova tra qualche istante.",
  CONFIGURATION_ERROR:
    "Servizio enti aggregatori non configurato: contatta il supporto tecnico.",
  AGGREGATOR_FN_TIMEOUT:
    "Il servizio di elaborazione non ha risposto in tempo: riprova più tardi.",
  AGGREGATOR_FN_UNAVAILABLE:
    "Servizio di elaborazione non raggiungibile: riprova tra qualche istante.",
  AGGREGATOR_FN_REJECTED:
    "Il servizio di elaborazione ha rifiutato la richiesta: contatta il supporto tecnico.",
  AGGREGATOR_FN_INVALID_RESPONSE:
    "Risposta non valida dal servizio di elaborazione: riprova o contatta il supporto tecnico.",
  INTERNAL_ERROR: "Errore interno durante l'elaborazione del CSV.",
  NETWORK_ERROR: "Connessione non riuscita: controlla la rete e riprova.",
};

const UNCERTAIN_OUTCOME =
  "L'increment potrebbe essere avvenuto comunque: non ripetere l'invio e verifica su Selfcare se gli enti risultano aggiunti.";

type SubmitError = {
  message: string;
  /** Esito non noto: l'utente non deve riprovare, va verificato su Selfcare. */
  uncertain?: boolean;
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
  },
  CONFIRMATION_EXPIRED: {
    message:
      "Anteprima scaduta (vale 15 minuti): rielabora il CSV e conferma di nuovo l'invio.",
  },
  CONFIRMATION_INVALID: {
    message:
      "I dati non corrispondono all'anteprima: rielabora il CSV e conferma di nuovo l'invio.",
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

function formatAggregates(count: number) {
  return count === 1 ? "1 ente aggregato" : `${count} enti aggregati`;
}

const invalidReasonLabels: Record<string, string> = {
  TAX_CODE_FORMAT: "deve avere 11 cifre o 16 caratteri",
  TAX_CODE_CHECKSUM: "carattere di controllo errato",
};

const sizeFormatter = new Intl.NumberFormat("it-IT", {
  maximumFractionDigits: 1,
});

function formatFileSize(bytes: number) {
  return bytes < 1024 * 1024
    ? `${sizeFormatter.format(bytes / 1024)} KB`
    : `${sizeFormatter.format(bytes / (1024 * 1024))} MB`;
}

function toRejectionMessage(rejections: FileRejection[]) {
  const code = rejections[0]?.errors[0]?.code;
  return (code && rejectionMessages[code]) || "File non valido.";
}

type Props = {
  aggregatorId: number;
};

export function AggregatorCsvUpload({ aggregatorId }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [rejection, setRejection] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [result, setResult] = useState<ParseAggregatorIncrementResult | null>(
    null,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submission, setSubmission] =
    useState<SubmitAggregatorIncrementResult | null>(null);
  // Blocca un secondo invio prima che lo stato isSubmitting sia renderizzato.
  const submittingRef = useRef(false);

  const isBusy = isParsing || isSubmitting;

  const onDrop = (accepted: File[], rejections: FileRejection[]) => {
    setResult(null);
    setSubmission(null);

    if (rejections.length > 0) {
      setFile(null);
      setRejection(toRejectionMessage(rejections));
      return;
    }

    setRejection(null);
    setFile(accepted[0] ?? null);
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "text/csv": [".csv"] },
    multiple: false,
    maxFiles: 1,
    minSize: 1,
    maxSize: MAX_CSV_BYTES,
    disabled: isBusy,
  });

  const onRemove = () => {
    setFile(null);
    setRejection(null);
    setResult(null);
    setSubmission(null);
  };

  const onParse = async () => {
    if (!file) return;

    setResult(null);
    setSubmission(null);
    setIsParsing(true);

    try {
      setResult(await parseAggregatorIncrement(aggregatorId, file));
    } catch (error) {
      void clientLogger.error(
        { error, info: { metadata: { aggregatorId } } },
        "parseAggregatorIncrement - failed",
      );
      setResult({ ok: false, error: "INTERNAL_ERROR" });
    } finally {
      setIsParsing(false);
    }
  };

  // Un solo tentativo per anteprima: per inviare di nuovo serve rielaborare il
  // CSV, così un esito incerto non diventa un doppio increment.
  const onSubmit = async () => {
    if (!result?.ok || submittingRef.current) return;

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      setSubmission(await submitAggregatorIncrement(aggregatorId, result.data));
    } catch (error) {
      void clientLogger.error(
        { error, info: { metadata: { aggregatorId } } },
        "submitAggregatorIncrement - failed",
      );
      setSubmission({ ok: false, error: "INTERNAL_ERROR" });
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Card className="flex w-full flex-col gap-4 p-6">
        <div className="flex flex-col gap-2">
          <h2 className="text-base font-semibold">CSV degli enti aggregati</h2>
          <p className="text-muted-foreground text-sm">
            Il file deve contenere le colonne:
          </p>
          <ColumnList columns={CSV_COLUMNS} />
          <p className="text-muted-foreground text-xs">
            Per gli aggregatori con origine IPA serve anche la colonna{" "}
            <code className="font-mono">{CSV_COLUMN_IPA}</code>.
          </p>
        </div>

        <div
          {...getRootProps({
            className: cn(
              "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-6 py-10 text-center transition-colors outline-none",
              "hover:bg-muted/50 focus-visible:ring-ring/50 focus-visible:ring-[3px]",
              isDragActive && "border-primary bg-primary/5",
              isBusy && "cursor-not-allowed opacity-60",
            ),
          })}
        >
          <input {...getInputProps()} />
          <UploadIcon className="text-muted-foreground size-8" />
          <p className="text-sm font-medium">
            {isDragActive
              ? "Rilascia qui il file"
              : "Trascina qui il file CSV o fai clic per selezionarlo"}
          </p>
          <p className="text-muted-foreground text-xs">
            Solo file .csv, massimo 5 MB
          </p>
        </div>

        {rejection && <Notice tone="error">{rejection}</Notice>}

        {file && (
          <div className="flex items-center gap-3 rounded-md border px-3 py-2">
            <FileTextIcon className="text-muted-foreground size-5 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{file.name}</p>
              <p className="text-muted-foreground text-xs">
                {formatFileSize(file.size)}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onRemove}
              disabled={isBusy}
              aria-label={`Rimuovi ${file.name}`}
            >
              <XIcon />
            </Button>
          </div>
        )}

        <div className="flex justify-end">
          <Button
            type="button"
            variant={result?.ok ? "outline" : "pagopaprimary"}
            onClick={onParse}
            disabled={!file || isBusy}
          >
            {isParsing ? <Spinner /> : <FileUpIcon />}
            {isParsing
              ? "Elaborazione in corso…"
              : result?.ok
                ? "Rielabora CSV"
                : "Elabora CSV"}
          </Button>
        </div>

        {result && <ParseOutcome result={result} />}
      </Card>

      {result?.ok && (
        <AggregatorPayloadPreview payload={result.data.payload}>
          {submission ? (
            <SubmitOutcome result={submission} />
          ) : (
            <SubmitConfirmation
              stats={result.data.stats}
              isSubmitting={isSubmitting}
              onConfirm={onSubmit}
            />
          )}
        </AggregatorPayloadPreview>
      )}
    </>
  );
}

type SubmitConfirmationProps = {
  stats: IncrementStats;
  isSubmitting: boolean;
  onConfirm: () => void;
};

function SubmitConfirmation({
  stats,
  isSubmitting,
  onConfirm,
}: SubmitConfirmationProps) {
  const discarded =
    stats.invalidRows === 0
      ? ""
      : stats.invalidRows === 1
        ? " La riga scartata non verrà inviata."
        : ` Le ${stats.invalidRows} righe scartate non verranno inviate.`;

  return (
    <div className="flex flex-col items-end gap-2 border-t pt-4">
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button type="button" variant="pagopaprimary" disabled={isSubmitting}>
            {isSubmitting ? <Spinner /> : <SendIcon />}
            {isSubmitting ? "Invio in corso…" : "Invia a Selfcare"}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Inviare gli enti aggregati a Selfcare?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Verranno aggiunti {formatAggregates(stats.included)} all&apos;ente
              aggregatore.{discarded} L&apos;operazione non si può annullare.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button type="button" variant="pagopaprimary" onClick={onConfirm}>
                Conferma invio
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {isSubmitting && (
        <p className="text-muted-foreground text-xs" role="status">
          L&apos;invio può richiedere fino a 2 minuti: attendi l&apos;esito
          senza chiudere la pagina.
        </p>
      )}
    </div>
  );
}

function SubmitOutcome({
  result,
}: {
  result: SubmitAggregatorIncrementResult;
}) {
  if (result.ok) {
    const { status, aggregates } = result.data;

    return (
      <Notice tone="success">
        <p>
          {status === "SENT"
            ? `Invio completato: ${formatAggregates(aggregates)} inviati a Selfcare.`
            : `Invio simulato (modalità mock): ${formatAggregates(aggregates)}, nessuna chiamata a Selfcare.`}
        </p>
      </Notice>
    );
  }

  const { message, uncertain } = toSubmitError(result);

  return (
    <Notice tone="error">
      <p>{message}</p>
      {uncertain && <p className="font-medium">{UNCERTAIN_OUTCOME}</p>}
    </Notice>
  );
}

function ParseOutcome({ result }: { result: ParseAggregatorIncrementResult }) {
  if (!result.ok) {
    const { missingColumns, invalidRows } = result.details ?? {};

    return (
      <Notice tone="error">
        {missingColumns && missingColumns.length > 0 ? (
          <>
            <p>Nel CSV mancano le colonne:</p>
            <ColumnList columns={missingColumns} />
          </>
        ) : (
          <p>{parseErrorMessages[result.error]}</p>
        )}
        {invalidRows && invalidRows.length > 0 && (
          <InvalidRowsList rows={invalidRows} />
        )}
      </Notice>
    );
  }

  const { stats, invalidRows } = result.data;

  return (
    <div className="flex flex-col gap-4">
      <Notice tone="success">
        <p>
          CSV elaborato:{" "}
          {stats.included === 1
            ? "1 ente aggregato incluso"
            : `${stats.included} enti aggregati inclusi`}{" "}
          nel payload. Controlla l&apos;anteprima qui sotto prima
          dell&apos;invio.
        </p>
      </Notice>

      <ParseStats stats={stats} />

      {invalidRows.length > 0 && (
        <Notice tone="warning">
          <p>
            Le righe seguenti sono state scartate e non verranno inviate:
            correggi il file e ricaricalo per includerle.
          </p>
          <InvalidRowsList rows={invalidRows} />
        </Notice>
      )}
    </div>
  );
}

function ParseStats({ stats }: { stats: IncrementStats }) {
  const items = [
    { label: "Righe nel file", value: stats.totalRows },
    { label: "Enti inclusi", value: stats.included },
    { label: "Duplicati rimossi", value: stats.duplicatesRemoved },
    { label: "Righe scartate", value: stats.invalidRows },
  ];

  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {items.map(({ label, value }) => (
        <div key={label} className="bg-muted/50 rounded-md px-3 py-2">
          <dt className="text-muted-foreground text-xs">{label}</dt>
          <dd className="text-lg font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function InvalidRowsList({ rows }: { rows: InvalidRow[] }) {
  return (
    <div className="flex flex-col gap-1">
      <ul className="max-h-48 space-y-1 overflow-y-auto pr-1 text-xs">
        {rows.map(({ row, missingFields, invalidFields }) => (
          <li key={row}>
            <span className="font-medium">Riga {row}:</span>{" "}
            {[
              missingFields.length > 0 &&
                `campi vuoti: ${missingFields.join(", ")}`,
              ...invalidFields.map(
                ({ field, reason }) =>
                  `${field} non valido (${invalidReasonLabels[reason] ?? "valore non ammesso"})`,
              ),
            ]
              .filter(Boolean)
              .join("; ")}
          </li>
        ))}
      </ul>
      <p className="text-muted-foreground text-xs">
        I numeri di riga sono quelli del file: l&apos;intestazione è la riga 1.
      </p>
    </div>
  );
}

function ColumnList({ columns }: { columns: readonly string[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {columns.map((column) => (
        <li key={column}>
          <code className="bg-muted rounded px-1.5 py-0.5 font-mono text-xs">
            {column}
          </code>
        </li>
      ))}
    </ul>
  );
}
