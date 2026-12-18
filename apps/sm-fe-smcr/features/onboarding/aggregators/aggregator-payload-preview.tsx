"use client";

import { DownloadIcon, SearchIcon } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  type IncrementPayloadAggregate,
  type IncrementPayloadPreview,
  toPayloadPreview,
} from "@/lib/aggregators/increment";

import { Notice } from "./notice";
import { TablePagination, usePagination } from "./table-pagination";

const ROLE_LABELS: Record<string, string> = {
  MANAGER: "Manager",
  DELEGATE: "Delegato",
};

type Props = {
  payload: Record<string, unknown>;
  /**
   * Azioni in fondo all'anteprima: invio a Selfcare ed esito. Mostrate solo
   * con il riepilogo disponibile: un payload che non si può rivedere non si invia.
   */
  children: ReactNode;
};

export function AggregatorPayloadPreview({ payload, children }: Props) {
  const preview = useMemo(() => toPayloadPreview(payload), [payload]);

  return (
    <Card className="flex w-full flex-col gap-6 p-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold">Anteprima del payload</h2>
        <p className="text-muted-foreground text-sm">
          Sono i dati che verranno inviati a Selfcare: controllali prima di
          procedere con l&apos;invio.
        </p>
      </div>

      {preview ? (
        <>
          <InstitutionSection preview={preview} />
          <UsersSection users={preview.users} />
          <AggregatesSection aggregates={preview.aggregates} />
        </>
      ) : (
        <Notice tone="error">
          <p>
            Riepilogo non disponibile: il payload non ha la forma attesa e non
            può essere inviato. Controlla il JSON qui sotto e contatta il
            supporto tecnico.
          </p>
        </Notice>
      )}

      <PayloadJson payload={payload} />

      {preview && children}
    </Card>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function InstitutionSection({ preview }: { preview: IncrementPayloadPreview }) {
  const { institution, billing, productId } = preview;

  const items = [
    { label: "Ragione sociale", value: institution.description },
    { label: "Codice fiscale", value: institution.taxCode, mono: true },
    { label: "Tipologia", value: institution.institutionType },
    {
      label: "Origine",
      value: `${institution.origin} · ${institution.originId}`,
    },
    { label: "PEC", value: institution.digitalAddress },
    {
      label: "Sede legale",
      value: `${institution.address}, ${institution.zipCode} ${institution.city} (${institution.county}), ${institution.country}`,
    },
    { label: "Codice ISTAT", value: institution.istatCode, mono: true },
    { label: "P.IVA", value: billing.vatNumber, mono: true },
    { label: "Codice destinatario", value: billing.recipientCode, mono: true },
    { label: "Prodotto", value: productId, mono: true },
  ];

  return (
    <Section title="Ente aggregatore">
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {items.map(({ label, value, mono }) => (
          <div key={label} className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-muted-foreground text-xs">{label}</dt>
            <dd className={mono ? "font-mono text-sm" : "text-sm break-words"}>
              {value || "—"}
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

function UsersSection({ users }: { users: IncrementPayloadPreview["users"] }) {
  return (
    <Section title={`Utenti dell'ente aggregatore (${users.length})`}>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-3">Nome e cognome</TableHead>
              <TableHead>Codice fiscale</TableHead>
              <TableHead>Email</TableHead>
              <TableHead className="pr-3">Ruolo</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user) => (
              <TableRow key={user.taxCode}>
                <TableCell className="pl-3 font-medium">
                  {user.name} {user.surname}
                </TableCell>
                <TableCell className="font-mono">{user.taxCode}</TableCell>
                <TableCell>{user.email}</TableCell>
                <TableCell className="pr-3">
                  {ROLE_LABELS[user.role] ?? user.role}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Section>
  );
}

function matches(aggregate: IncrementPayloadAggregate, query: string) {
  return [
    aggregate.description,
    aggregate.taxCode,
    aggregate.vatNumber,
    aggregate.city,
  ].some((value) => value.toLowerCase().includes(query));
}

function AggregatesSection({
  aggregates,
}: {
  aggregates: IncrementPayloadAggregate[];
}) {
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      normalizedQuery
        ? aggregates.filter((aggregate) => matches(aggregate, normalizedQuery))
        : aggregates,
    [aggregates, normalizedQuery],
  );
  const { pageRows, pagination, resetPage } = usePagination(filtered);
  // Per gli aggregatori IPA l'originId degli aggregati è il Cod IPA del CSV.
  const showIpaCode = aggregates.some(({ origin }) => origin === "IPA");

  return (
    <Section title={`Enti aggregati (${aggregates.length})`}>
      <div className="relative">
        <SearchIcon className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
        <Input
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            resetPage();
          }}
          placeholder="Cerca per ragione sociale, codice fiscale, P.IVA o città"
          aria-label="Cerca negli enti aggregati"
          className="pl-9"
        />
      </div>

      <div className="overflow-hidden rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-3">Ente</TableHead>
              <TableHead>Codice fiscale</TableHead>
              <TableHead>Sede legale</TableHead>
              <TableHead className={showIpaCode ? undefined : "pr-3"}>
                Codice ISTAT
              </TableHead>
              {showIpaCode && <TableHead className="pr-3">Cod IPA</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageRows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={showIpaCode ? 5 : 4}
                  className="text-muted-foreground py-6 text-center"
                >
                  Nessun ente aggregato corrisponde alla ricerca.
                </TableCell>
              </TableRow>
            ) : (
              pageRows.map((aggregate) => (
                <TableRow key={aggregate.taxCode}>
                  <TableCell className="pl-3 whitespace-normal">
                    <p className="font-medium">{aggregate.description}</p>
                    <p className="text-muted-foreground text-xs">
                      {aggregate.digitalAddress}
                    </p>
                  </TableCell>
                  <TableCell>
                    <p className="font-mono">{aggregate.taxCode}</p>
                    {aggregate.vatNumber && (
                      <p className="text-muted-foreground font-mono text-xs">
                        P.IVA {aggregate.vatNumber}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <p>{aggregate.address}</p>
                    <p className="text-muted-foreground text-xs">
                      {aggregate.zipCode} {aggregate.city} ({aggregate.county})
                    </p>
                  </TableCell>
                  <TableCell
                    className={showIpaCode ? "font-mono" : "pr-3 font-mono"}
                  >
                    {aggregate.istatCode || "—"}
                  </TableCell>
                  {showIpaCode && (
                    <TableCell className="pr-3 font-mono">
                      {aggregate.originId}
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <TablePagination {...pagination} />
      </div>
    </Section>
  );
}

function PayloadJson({ payload }: { payload: Record<string, unknown> }) {
  const onDownload = () => {
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "payload-increment.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <Accordion type="single" collapsible className="rounded-md border px-3">
      <AccordionItem value="json">
        <AccordionTrigger>Payload JSON</AccordionTrigger>
        <AccordionContent className="flex flex-col gap-2">
          <div className="flex justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onDownload}
            >
              <DownloadIcon />
              Scarica JSON
            </Button>
          </div>
          <JsonBlock payload={payload} />
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

// Montato solo con l'accordion aperto: su CSV grandi il JSON formattato pesa.
function JsonBlock({ payload }: { payload: Record<string, unknown> }) {
  const json = useMemo(() => JSON.stringify(payload, null, 2), [payload]);

  return (
    <pre className="bg-muted max-h-96 overflow-auto rounded-md p-3 font-mono text-xs">
      {json}
    </pre>
  );
}
