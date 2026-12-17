"use client";

import { PencilIcon, PlusIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import {
  TablePagination,
  usePagination,
} from "@/features/onboarding/aggregators/table-pagination";
import type { AggregatorDetail } from "@/lib/services/aggregators.service";

type Props = {
  aggregators: AggregatorDetail[];
};

export function AggregatorsRegistry({ aggregators }: Props) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AggregatorDetail | null>(null);
  // Nuova chiave a ogni apertura: la form riparte dai valori dell'ente scelto
  const [formKey, setFormKey] = useState(0);
  // Paginazione lato FE: gli enti arrivano tutti dal DB in una sola lettura.
  const { pageRows, pagination } = usePagination(aggregators);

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

          <TablePagination {...pagination} />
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
