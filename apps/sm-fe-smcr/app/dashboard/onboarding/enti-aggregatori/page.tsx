export const dynamic = "force-dynamic";

import Link from "next/link";
import { Suspense } from "react";

import { AggregatorSelection } from "@/features/onboarding/aggregators/aggregator-selection";
import { AggregatorsEmptyState } from "@/features/onboarding/aggregators/aggregators-empty-state";
import { readAggregatorOptions } from "@/lib/services/aggregators.service";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";

export default function AggregatorsPage() {
  return (
    <div className="h-full w-full p-2 md:p-4">
      <div className="inline-flex w-full items-center justify-between border-b p-2">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <SidebarTrigger className="size-4" />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href="/dashboard">Dashboard</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href="/dashboard/onboarding">Onboarding</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Enti aggregatori</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <div className="mt-4 flex flex-col gap-6 md:mt-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight">
            Enti aggregatori
          </h1>
          <p className="text-muted-foreground max-w-3xl text-sm md:text-base">
            Seleziona l&apos;ente aggregatore per avviare il caricamento del CSV
            degli enti aggregati.
          </p>
        </header>

        <Suspense fallback={<Skeleton className="h-48 w-full rounded-2xl" />}>
          <AggregatorsContent />
        </Suspense>
      </div>
    </div>
  );
}

async function AggregatorsContent() {
  const { data, error } = await readAggregatorOptions();

  if (error || !data) {
    return (
      <p className="text-destructive text-sm" role="alert">
        {error ?? "Dati non disponibili."}
      </p>
    );
  }

  if (data.length === 0) {
    return <AggregatorsEmptyState />;
  }

  return <AggregatorSelection aggregators={data} />;
}
