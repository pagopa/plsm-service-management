import "server-only";

import { asc, eq } from "drizzle-orm";
import { z } from "zod";

import { serverEnv } from "@/config/env";
import { getDb } from "@/db";
import { aggregators } from "@/db/schema";
import logger from "@/lib/logger/logger.server";
import { logServerError } from "@/lib/logger/logger.server.helpers";

const SELFCARE_INSTITUTIONS_URL =
  "https://api.selfcare.pagopa.it/external/support/v1/institutions";
const SELFCARE_TIMEOUT_MS = 15_000;

const selfcareInstitutionsSchema = z.object({
  institutions: z.array(z.unknown()),
});

export type AggregatorOption = Pick<
  typeof aggregators.$inferSelect,
  "id" | "description"
>;

export async function readAggregatorOptions(): Promise<{
  data: AggregatorOption[] | null;
  error: string | null;
}> {
  try {
    const data = await getDb()
      .select({ id: aggregators.id, description: aggregators.description })
      .from(aggregators)
      .orderBy(asc(aggregators.description));

    return { data, error: null };
  } catch (error) {
    logServerError(error, "readAggregatorOptions - database error");
    return {
      data: null,
      error: "Impossibile caricare gli enti aggregatori.",
    };
  }
}

export type AggregatorUniquenessStatus =
  | "unique"
  | "double_profile"
  | "not_on_selfcare";

export type AggregatorUniquenessErrorCode =
  | "aggregator_not_found"
  | "selfcare_error"
  | "internal_error";

export type AggregatorUniquenessResult =
  | { ok: true; status: AggregatorUniquenessStatus; institutionsCount: number }
  | { ok: false; error: AggregatorUniquenessErrorCode };

function toUniquenessStatus(count: number): AggregatorUniquenessStatus {
  if (count === 0) return "not_on_selfcare";
  return count === 1 ? "unique" : "double_profile";
}

/**
 * Conta su Selfcare le institution con il CF dell'aggregatore: più di una è un
 * doppio profilo (va applicato il runbook AR), nessuna blocca l'increment.
 * Conta solo Selfcare: il flag has_double_profile del DB non è considerato.
 * Non controlla i permessi: lo fa chi la chiama (action della 921, raccordo 932).
 */
export async function checkAggregatorUniqueness(
  aggregatorId: number,
): Promise<AggregatorUniquenessResult> {
  let aggregator: { taxCode: string } | undefined;

  try {
    [aggregator] = await getDb()
      .select({ taxCode: aggregators.taxCode })
      .from(aggregators)
      .where(eq(aggregators.id, aggregatorId))
      .limit(1);
  } catch (error) {
    logServerError(error, "checkAggregatorUniqueness - database error", {
      aggregatorId,
    });
    return { ok: false, error: "internal_error" };
  }

  if (!aggregator) {
    return { ok: false, error: "aggregator_not_found" };
  }

  let institutionsCount: number;

  try {
    const response = await fetch(
      `${SELFCARE_INSTITUTIONS_URL}?taxCode=${encodeURIComponent(aggregator.taxCode)}`,
      {
        headers: {
          "Ocp-Apim-Subscription-Key":
            serverEnv.FE_SMCR_API_KEY_INSTITUTION ?? "",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(SELFCARE_TIMEOUT_MS),
      },
    );

    if (response.status === 404) {
      institutionsCount = 0;
    } else if (!response.ok) {
      logger.error(
        {
          request: {
            method: "GET",
            path: SELFCARE_INSTITUTIONS_URL,
            statusCode: response.status,
          },
          info: {
            event: "aggregators.uniqueness.selfcare_failed",
            metadata: { aggregatorId },
          },
        },
        "checkAggregatorUniqueness - unexpected Selfcare status",
      );
      return { ok: false, error: "selfcare_error" };
    } else {
      const parsed = selfcareInstitutionsSchema.safeParse(
        await response.json(),
      );

      if (!parsed.success) {
        logServerError(
          parsed.error,
          "checkAggregatorUniqueness - invalid Selfcare response",
          { aggregatorId },
        );
        return { ok: false, error: "selfcare_error" };
      }

      institutionsCount = parsed.data.institutions.length;
    }
  } catch (error) {
    logServerError(error, "checkAggregatorUniqueness - Selfcare fetch error", {
      aggregatorId,
    });
    return { ok: false, error: "selfcare_error" };
  }

  const status = toUniquenessStatus(institutionsCount);

  logger.info(
    {
      info: {
        event: "aggregators.uniqueness.checked",
        metadata: { aggregatorId, status, institutionsCount },
      },
    },
    "checkAggregatorUniqueness - completed",
  );

  return { ok: true, status, institutionsCount };
}
