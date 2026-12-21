"use client";

import { FileTextIcon, SendIcon } from "lucide-react";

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
import type {
  IncrementParseResponse,
  IncrementPayloadPreview,
  IncrementStats,
} from "@/lib/aggregators/increment";

import { InvalidRowsList } from "./aggregator-csv-upload";
import { formatAggregates } from "./aggregator-increment-outcome";
import { AggregatorPayloadPreview } from "./aggregator-payload-preview";
import { Notice } from "./notice";

type Props = {
  aggregatorName: string;
  fileName: string;
  data: IncrementParseResponse;
  preview: IncrementPayloadPreview | null;
};

export function AggregatorIncrementReview({
  aggregatorName,
  fileName,
  data,
  preview,
}: Props) {
  const { stats, invalidRows, payload } = data;

  return (
    <>
      <Card className="flex w-full flex-col gap-4 p-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-semibold">
            Riepilogo dell&apos;elaborazione
          </h2>
          <p className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-sm">
            <span className="truncate">{aggregatorName}</span>
            <span aria-hidden="true">·</span>
            <FileTextIcon className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{fileName}</span>
          </p>
        </div>

        <ParseStats stats={stats} />

        {invalidRows.length > 0 && (
          <Notice tone="warning">
            <p>
              Le righe seguenti sono state scartate e non verranno inviate:
              torna indietro e carica il file corretto per includerle.
            </p>
            <InvalidRowsList rows={invalidRows} />
          </Notice>
        )}
      </Card>

      <AggregatorPayloadPreview payload={payload} preview={preview} />
    </>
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

type SubmitConfirmationProps = {
  stats: IncrementStats;
  isSubmitting: boolean;
  onConfirm: () => void;
};

export function SubmitConfirmation({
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
  );
}
