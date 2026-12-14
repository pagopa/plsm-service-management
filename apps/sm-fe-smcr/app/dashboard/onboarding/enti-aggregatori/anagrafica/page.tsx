export const dynamic = "force-dynamic";

import Link from "next/link";
import { Suspense } from "react";

import { AggregatorsRegistry } from "@/features/onboarding/aggregators/aggregators-registry";
import { readAggregators } from "@/lib/services/aggregators.service";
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

export default function AggregatorsRegistryPage() {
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
              <BreadcrumbLink asChild>
                <Link href="/dashboard/onboarding/enti-aggregatori">
                  Enti aggregatori
                </Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Anagrafica</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <div className="mt-4 flex flex-col gap-6 md:mt-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight">
            Anagrafica enti aggregatori
          </h1>
          <p className="text-muted-foreground max-w-3xl text-sm md:text-base">
            Censisci nuovi enti aggregatori o aggiorna anagrafica e utenti di
            quelli esistenti.
          </p>
        </header>

        <Suspense fallback={<Skeleton className="h-64 w-full rounded-2xl" />}>
          <AggregatorsRegistryContent />
        </Suspense>
      </div>
    </div>
  );
}

async function AggregatorsRegistryContent() {
  const { data, error } = await readAggregators();

  if (error || !data) {
    return (
      <p className="text-destructive text-sm" role="alert">
        {error ?? "Dati non disponibili."}
      </p>
    );
  }

  return <AggregatorsRegistry aggregators={data} />;
}
