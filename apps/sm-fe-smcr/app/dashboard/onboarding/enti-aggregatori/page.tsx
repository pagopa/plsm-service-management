export const dynamic = "force-dynamic";

import { Settings2Icon } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { AggregatorIncrementWizard } from "@/features/onboarding/aggregators/aggregator-increment-wizard";
import { AggregatorsRegistry } from "@/features/onboarding/aggregators/aggregators-registry";
import { readAggregatorOptions } from "@/lib/services/aggregators.service";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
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

      <div className="mx-auto mt-4 flex w-full max-w-4xl flex-col gap-6 md:mt-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-bold tracking-tight">
              Enti aggregatori
            </h1>
            <p className="text-muted-foreground max-w-3xl text-sm md:text-base">
              Seleziona l&apos;ente aggregatore per avviare il caricamento del
              CSV degli enti aggregati.
            </p>
          </div>
          <Button variant="outline" asChild>
            <Link href="/dashboard/onboarding/enti-aggregatori/anagrafica">
              <Settings2Icon className="size-4" />
              Gestisci anagrafica
            </Link>
          </Button>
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
    return <AggregatorsRegistry aggregators={[]} />;
  }

  return <AggregatorIncrementWizard aggregators={data} />;
}
