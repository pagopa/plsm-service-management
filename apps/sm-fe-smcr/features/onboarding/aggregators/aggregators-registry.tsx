"use client";

import {
  ChevronLeft,
  ChevronRight,
  PencilIcon,
  PlusIcon,
} from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AggregatorFormSheet } from "@/features/onboarding/aggregators/aggregator-form-sheet";
import { AggregatorsEmptyState } from "@/features/onboarding/aggregators/aggregators-empty-state";
import type { AggregatorDetail } from "@/lib/services/aggregators.service";

const PAGE_SIZES = [10, 25, 50] as const;

type Props = {
  aggregators: AggregatorDetail[];
};

export function AggregatorsRegistry({ aggregators }: Props) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AggregatorDetail | null>(null);
  // Nuova chiave a ogni apertura: la form riparte dai valori dell'ente scelto
  const [formKey, setFormKey] = useState(0);
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZES[0]);
  const [page, setPage] = useState(1);

  // Paginazione lato FE: gli enti arrivano tutti dal DB in una sola lettura.
  // safePage tiene la pagina valida anche se la lista si accorcia dopo un salvataggio.
  const totalPages = Math.max(1, Math.ceil(aggregators.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const pageRows = aggregators.slice(start, start + pageSize);
  const rangeLabel = `${start + 1} - ${Math.min(start + pageSize, aggregators.length)} di ${aggregators.length}`;

  const openSheet = (aggregator: AggregatorDetail | null) => {
    setEditing(aggregator);
    setFormKey((key) => key + 1);
    setOpen(true);
  };

  const addButton = (
    <Button variant="pagopaprimary" onClick={() => openSheet(null)}>
      <PlusIcon className="size-4" />
      Aggiungi Ente Aggregatore
    </Button>
  );

  return (
    <>
      {aggregators.length === 0 ? (
        <AggregatorsEmptyState action={addButton} />
      ) : (
        <Card className="gap-0 overflow-hidden py-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
            <p className="text-muted-foreground text-sm">
              {aggregators.length === 1
                ? "1 ente censito"
                : `${aggregators.length} enti censiti`}
            </p>
            {addButton}
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Descrizione</TableHead>
                <TableHead>Codice fiscale</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Origine</TableHead>
                <TableHead className="text-right">Utenti</TableHead>
                <TableHead className="w-16 pr-4">
                  <span className="sr-only">Azioni</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageRows.map((aggregator) => (
                <TableRow key={aggregator.id}>
                  <TableCell className="pl-4 font-medium">
                    {aggregator.description}
                  </TableCell>
                  <TableCell className="font-mono">
                    {aggregator.taxCode}
                  </TableCell>
                  <TableCell>{aggregator.institutionType}</TableCell>
                  <TableCell>{aggregator.origin}</TableCell>
                  <TableCell className="text-right">
                    {aggregator.users.length}
                  </TableCell>
                  <TableCell className="pr-4 text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Modifica ${aggregator.description}`}
                      onClick={() => openSheet(aggregator)}
                    >
                      <PencilIcon className="size-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="flex flex-col gap-3 border-t p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-muted-foreground flex items-center gap-2 text-sm">
              <Select
                value={String(pageSize)}
                onValueChange={(value) => {
                  setPageSize(Number(value));
                  setPage(1);
                }}
              >
                <SelectTrigger
                  className="h-8 w-[72px]"
                  aria-label="Righe per pagina"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAGE_SIZES.map((size) => (
                    <SelectItem key={size} value={String(size)}>
                      {size}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <span>per pagina</span>
            </div>
            <p className="text-muted-foreground text-center text-sm">
              {rangeLabel}
            </p>
            <div className="flex justify-center gap-1 sm:justify-end">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-8"
                disabled={safePage <= 1}
                onClick={() => setPage(safePage - 1)}
                aria-label="Pagina precedente"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-8"
                disabled={safePage >= totalPages}
                onClick={() => setPage(safePage + 1)}
                aria-label="Pagina successiva"
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        </Card>
      )}

      <AggregatorFormSheet
        key={formKey}
        open={open}
        onOpenChange={setOpen}
        aggregator={editing}
      />
    </>
  );
}
