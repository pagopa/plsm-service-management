import "server-only";

import { eq, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { aggregatorIncrementSubmissions } from "@/db/schema";
import { logServerError } from "@/lib/logger/logger.server.helpers";

import type { AggregatorFnResult } from "./aggregator-fn.service";

// Deduplica degli invii dell'increment (SMION-932). Il confirmationToken
// garantisce che il payload sia quello del parse ma è riutilizzabile: questa
// tabella garantisce che lo stesso payload arrivi a Selfcare una volta sola,
// anche con doppio clic, più istanze o più slot dell'App Service.

export type SubmissionStatus =
  | "IN_PROGRESS"
  | "SENT"
  | "MOCKED"
  | "FAILED"
  | "UNKNOWN";

/** Stati in cui lo stesso payload si può inviare di nuovo. */
const RETRYABLE_STATUSES: SubmissionStatus[] = ["FAILED", "MOCKED"];

export type BlockingStatus = Exclude<SubmissionStatus, "FAILED" | "MOCKED">;

export type AcquireSubmissionResult =
  | { ok: true; id: number }
  | { ok: false; error: "blocked"; status: BlockingStatus }
  | { ok: false; error: "internal_error" };

/**
 * Prenota l'invio in modo atomico: inserisce la riga IN_PROGRESS oppure la
 * riprende se l'invio precedente è FAILED o MOCKED. Una sola richiesta per
 * payload può vincere; le altre ricevono lo stato che le blocca.
 */
export async function acquireSubmission(
  aggregatorId: number,
  payloadHash: string,
): Promise<AcquireSubmissionResult> {
  const table = aggregatorIncrementSubmissions;

  try {
    const db = getDb();
    const [acquired] = await db
      .insert(table)
      .values({ aggregatorId, payloadHash, status: "IN_PROGRESS" })
      .onConflictDoUpdate({
        target: table.payloadHash,
        set: {
          aggregatorId,
          status: "IN_PROGRESS",
          aggregatesCount: null,
          fnStatus: null,
          fnError: null,
          updatedAt: sql`now()`,
        },
        setWhere: sql`${table.status} IN ('FAILED', 'MOCKED')`,
      })
      .returning({ id: table.id });

    if (acquired) return { ok: true, id: acquired.id };

    const [existing] = await db
      .select({ status: table.status })
      .from(table)
      .where(eq(table.payloadHash, payloadHash))
      .limit(1);

    const status = existing?.status as SubmissionStatus | undefined;
    if (!status || RETRYABLE_STATUSES.includes(status)) {
      // Riga cambiata tra le due query: non rischio un secondo invio.
      return { ok: false, error: "blocked", status: "IN_PROGRESS" };
    }

    return { ok: false, error: "blocked", status: status as BlockingStatus };
  } catch (error) {
    logServerError(error, "acquireSubmission - database error", {
      aggregatorId,
    });
    return { ok: false, error: "internal_error" };
  }
}

function errorCode(body: unknown): string | undefined {
  if (typeof body === "object" && body !== null && "error" in body) {
    return typeof body.error === "string" ? body.error : undefined;
  }
  return undefined;
}

function selfcareStatus(body: unknown): number | undefined {
  if (typeof body !== "object" || body === null || !("details" in body)) {
    return undefined;
  }
  const details = body.details;
  if (
    typeof details === "object" &&
    details !== null &&
    "selfcareStatus" in details
  ) {
    return typeof details.selfcareStatus === "number"
      ? details.selfcareStatus
      : undefined;
  }
  return undefined;
}

/**
 * Traduce l'esito della function nello stato della riga. Nel dubbio UNKNOWN:
 * blocca un nuovo invio finché qualcuno non verifica su Selfcare.
 */
export function outcomeStatus(result: AggregatorFnResult): {
  status: Exclude<SubmissionStatus, "IN_PROGRESS">;
  aggregatesCount?: number;
} {
  const { status, body } = result;

  if (status >= 200 && status < 300) {
    const parsed = body as { status: "SENT" | "MOCKED"; aggregates: number };
    return { status: parsed.status, aggregatesCount: parsed.aggregates };
  }

  const code = errorCode(body);

  // Rifiuti prima dell'invio a Selfcare: si può riprovare.
  if (status >= 400 && status < 500) return { status: "FAILED" };
  if (code === "CONFIGURATION_ERROR" || code === "AGGREGATOR_FN_REJECTED") {
    return { status: "FAILED" };
  }

  // Selfcare ha risposto con un errore: un 4xx è un rifiuto, un 5xx non dice
  // se l'increment è stato applicato.
  if (code === "SELC_INCREMENT_FAILED") {
    const selc = selfcareStatus(body);
    return selc !== undefined && selc >= 400 && selc < 500
      ? { status: "FAILED" }
      : { status: "UNKNOWN" };
  }

  // SELC_INCREMENT_TIMEOUT, AGGREGATOR_FN_OUTCOME_UNKNOWN e ogni altro 5xx.
  return { status: "UNKNOWN" };
}

/**
 * Registra l'esito. Se la scrittura fallisce la riga resta IN_PROGRESS e
 * continua a bloccare: meglio un blocco da sbloccare a mano che un doppio invio.
 */
export async function completeSubmission(
  id: number,
  result: AggregatorFnResult,
): Promise<void> {
  const outcome = outcomeStatus(result);

  try {
    await getDb()
      .update(aggregatorIncrementSubmissions)
      .set({
        status: outcome.status,
        aggregatesCount: outcome.aggregatesCount ?? null,
        fnStatus: result.status,
        fnError: errorCode(result.body) ?? null,
        updatedAt: sql`now()`,
      })
      .where(eq(aggregatorIncrementSubmissions.id, id));
  } catch (error) {
    logServerError(error, "completeSubmission - database error", {
      submissionId: id,
      outcome: outcome.status,
    });
  }
}
