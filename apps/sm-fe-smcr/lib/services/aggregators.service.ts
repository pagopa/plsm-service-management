import "server-only";

import { eq, sql } from "drizzle-orm";
import { z } from "zod";

import { serverEnv } from "@/config/env";
import { getDb } from "@/db";
import { aggregators, aggregatorUsers } from "@/db/schema";
import type { AggregatorFormValues } from "@/lib/aggregators/schema";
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

export type AggregatorUser = Pick<
  typeof aggregatorUsers.$inferSelect,
  "taxCode" | "name" | "surname" | "email" | "role"
>;

export async function readAggregatorOptions(): Promise<{
  data: AggregatorOption[] | null;
  error: string | null;
}> {
  try {
    const data = await getDb().query.aggregators.findMany({
      columns: { id: true, description: true },
      orderBy: { description: "asc" },
    });

    return { data, error: null };
  } catch (error) {
    logServerError(error, "readAggregatorOptions - database error");
    return {
      data: null,
      error: "Impossibile caricare gli enti aggregatori.",
    };
  }
}

export type AggregatorDetail = Omit<
  typeof aggregators.$inferSelect,
  "hasDoubleProfile" | "createdAt" | "updatedAt"
> & { users: AggregatorUser[] };

export async function readAggregators(): Promise<{
  data: AggregatorDetail[] | null;
  error: string | null;
}> {
  try {
    const data = await getDb().query.aggregators.findMany({
      columns: { hasDoubleProfile: false, createdAt: false, updatedAt: false },
      with: {
        users: {
          columns: {
            taxCode: true,
            name: true,
            surname: true,
            email: true,
            role: true,
          },
          orderBy: { id: "asc" },
        },
      },
      orderBy: { description: "asc" },
    });

    return { data, error: null };
  } catch (error) {
    logServerError(error, "readAggregators - database error");
    return {
      data: null,
      error: "Impossibile caricare gli enti aggregatori.",
    };
  }
}

export type SaveAggregatorErrorCode =
  | "tax_code_taken"
  | "aggregator_not_found"
  | "internal_error";

export type SaveAggregatorResult =
  | { ok: true; id: number }
  | { ok: false; error: SaveAggregatorErrorCode };

export async function createAggregator(
  input: AggregatorFormValues,
): Promise<SaveAggregatorResult> {
  const { users, ...fields } = input;

  try {
    const id = await getDb().transaction(async (tx) => {
      const [row] = await tx
        .insert(aggregators)
        .values(fields)
        .returning({ id: aggregators.id });

      if (!row) {
        throw new Error("Insert dell'aggregatore senza id restituito");
      }

      await tx
        .insert(aggregatorUsers)
        .values(users.map((user) => ({ ...user, aggregatorId: row.id })));

      return row.id;
    });

    logger.info(
      {
        info: { event: "aggregators.created", metadata: { aggregatorId: id } },
      },
      "createAggregator - completed",
    );
    return { ok: true, id };
  } catch (error) {
    return toSaveError(error, "createAggregator - database error");
  }
}

/** Aggiorna l'anagrafica e sostituisce gli utenti; has_double_profile resta invariato. */
export async function updateAggregator(
  aggregatorId: number,
  input: AggregatorFormValues,
): Promise<SaveAggregatorResult> {
  const { users, ...fields } = input;

  try {
    const updated = await getDb().transaction(async (tx) => {
      const [row] = await tx
        .update(aggregators)
        .set({ ...fields, updatedAt: sql`now()` })
        .where(eq(aggregators.id, aggregatorId))
        .returning({ id: aggregators.id });

      if (!row) {
        return false;
      }

      await tx
        .delete(aggregatorUsers)
        .where(eq(aggregatorUsers.aggregatorId, aggregatorId));
      await tx
        .insert(aggregatorUsers)
        .values(users.map((user) => ({ ...user, aggregatorId })));

      return true;
    });

    if (!updated) {
      return { ok: false, error: "aggregator_not_found" };
    }

    logger.info(
      { info: { event: "aggregators.updated", metadata: { aggregatorId } } },
      "updateAggregator - completed",
    );
    return { ok: true, id: aggregatorId };
  } catch (error) {
    return toSaveError(error, "updateAggregator - database error", {
      aggregatorId,
    });
  }
}

function toSaveError(
  error: unknown,
  message: string,
  metadata?: Record<string, unknown>,
): { ok: false; error: SaveAggregatorErrorCode } {
  // DrizzleQueryError mette nel messaggio la query con i parametri (CF, email e
  // nomi degli utenti): si logga solo l'errore Postgres che contiene.
  const cause =
    error instanceof Error && error.cause !== undefined ? error.cause : error;
  const { code, constraint } = (cause ?? {}) as {
    code?: string;
    constraint?: string;
  };

  if (code === "23505" && constraint === "aggregators_tax_code_key") {
    return { ok: false, error: "tax_code_taken" };
  }

  logServerError(cause, message, metadata);
  return { ok: false, error: "internal_error" };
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

  return checkSelfcareUniqueness(aggregatorId, aggregator.taxCode);
}

/**
 * Come checkAggregatorUniqueness, per chi ha già letto il CF dal DB (raccordo
 * 932): evita una seconda lettura. aggregatorId serve solo per i log.
 */
export async function checkSelfcareUniqueness(
  aggregatorId: number,
  taxCode: string,
): Promise<AggregatorUniquenessResult> {
  let institutionsCount: number;

  try {
    const response = await fetch(
      `${SELFCARE_INSTITUTIONS_URL}?taxCode=${encodeURIComponent(taxCode)}`,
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

/** Aggregatore nel formato atteso da /parse di sm-aggregator-fn (AggregatorSchema). */
export type IncrementAggregator = Omit<
  typeof aggregators.$inferSelect,
  "id" | "hasDoubleProfile" | "createdAt" | "updatedAt"
> & { id: string; users: AggregatorUser[] };

export type ReadIncrementAggregatorResult =
  | {
      ok: true;
      aggregator: IncrementAggregator;
      hasDoubleProfile: boolean;
    }
  | { ok: false; error: "aggregator_not_found" | "internal_error" };

/**
 * Legge l'aggregatore da inoltrare alla function (raccordo SMION-932): il browser
 * manda solo l'id, i dati dell'ente arrivano sempre dal DB.
 */
export async function readIncrementAggregator(
  aggregatorId: number,
): Promise<ReadIncrementAggregatorResult> {
  try {
    const row = await getDb().query.aggregators.findFirst({
      where: { id: aggregatorId },
      columns: { createdAt: false, updatedAt: false },
      with: {
        users: {
          columns: {
            taxCode: true,
            name: true,
            surname: true,
            email: true,
            role: true,
          },
          orderBy: { id: "asc" },
        },
      },
    });

    if (!row) return { ok: false, error: "aggregator_not_found" };

    const { id, hasDoubleProfile, ...fields } = row;
    return {
      ok: true,
      aggregator: { ...fields, id: String(id) },
      hasDoubleProfile,
    };
  } catch (error) {
    logServerError(error, "readIncrementAggregator - database error", {
      aggregatorId,
    });
    return { ok: false, error: "internal_error" };
  }
}
