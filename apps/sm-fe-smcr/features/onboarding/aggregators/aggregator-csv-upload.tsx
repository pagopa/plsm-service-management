"use client";

import { FileTextIcon, UploadIcon, XIcon } from "lucide-react";
import { type FileRejection, useDropzone } from "react-dropzone";

import { Button } from "@/components/ui/button";
import {
  CSV_COLUMN_IPA,
  CSV_COLUMNS,
  type InvalidRow,
  MAX_CSV_BYTES,
  type ParseAggregatorIncrementErrorCode,
  type ParseAggregatorIncrementResult,
} from "@/lib/aggregators/increment";
import { cn } from "@/lib/utils";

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

export type ParseFailure = Extract<
  ParseAggregatorIncrementResult,
  { ok: false }
>;

type Props = {
  file: File | null;
  rejection: string | null;
  /** Errore dell'ultima elaborazione: il file va corretto e ricaricato. */
  parseError: ParseFailure | null;
  disabled: boolean;
  onFileChange: (file: File | null, rejection: string | null) => void;
};

export function AggregatorCsvUpload({
  file,
  rejection,
  parseError,
  disabled,
  onFileChange,
}: Props) {
  const onDrop = (accepted: File[], rejections: FileRejection[]) => {
    if (rejections.length > 0) {
      onFileChange(null, toRejectionMessage(rejections));
      return;
    }

    onFileChange(accepted[0] ?? null, null);
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "text/csv": [".csv"] },
    multiple: false,
    maxFiles: 1,
    minSize: 1,
    maxSize: MAX_CSV_BYTES,
    disabled,
  });

  return (
    <section className="flex flex-col gap-4">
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
            disabled && "cursor-not-allowed opacity-60",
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
            onClick={() => onFileChange(null, null)}
            disabled={disabled}
            aria-label={`Rimuovi ${file.name}`}
          >
            <XIcon />
          </Button>
        </div>
      )}

      {parseError && <ParseErrorOutcome result={parseError} />}
    </section>
  );
}

function ParseErrorOutcome({ result }: { result: ParseFailure }) {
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

export function InvalidRowsList({ rows }: { rows: InvalidRow[] }) {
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
