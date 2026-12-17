import "server-only";

import { z } from "zod";

import { serverEnv } from "@/config/env";
import logger from "@/lib/logger/logger.server";
import { logServerError } from "@/lib/logger/logger.server.helpers";

// Raccordo FE → sm-aggregator-fn (SMION-932). Contratto in
// apps/sm-aggregator-fn/_shared/contract.ts e openapi.yaml (SMION-928).

export const PARSE_TIMEOUT_MS = 30_000;
// La function attende Selfcare fino a 120 s (DEFAULT_TIMEOUT_MS del selfcareClient):
// il FE aspetta di più, così l'esito di Selfcare non va perso.
export const SUBMIT_TIMEOUT_MS = 150_000;

export type AggregatorFnOperation = "parse" | "submit";

export type AggregatorFnResult = {
  status: number;
  body: unknown;
};

const PATHS: Record<AggregatorFnOperation, string> = {
  parse: "/api/v1/increment/parse",
  submit: "/api/v1/increment/submit",
};

// Controllo minimo delle risposte positive (contratto in contract.ts della
// function): il dettaglio del payload lo valida la function stessa.
const SUCCESS_SCHEMAS: Record<AggregatorFnOperation, z.ZodType> = {
  parse: z.object({
    payload: z.record(z.string(), z.unknown()),
    stats: z.object({
      totalRows: z.number(),
      included: z.number(),
      duplicatesRemoved: z.number(),
      invalidRows: z.number(),
    }),
    invalidRows: z.array(z.unknown()),
  }),
  submit: z.object({
    status: z.enum(["SENT", "MOCKED"]),
    aggregates: z.number(),
  }),
};

const OUTCOME_UNKNOWN_MESSAGE =
  "Esito dell'invio sconosciuto: l'increment potrebbe essere comunque avvenuto. Verifica su Selfcare prima di riprovare.";

function errorResult(
  status: number,
  error: string,
  message: string,
  details?: Record<string, unknown>,
) {
  return {
    status,
    body: details ? { error, message, details } : { error, message },
  };
}

/**
 * Chiama la function una sola volta, senza retry: un submit ripetuto può
 * produrre un doppio increment su Selfcare. Lo status e il body JSON della
 * function (errori compresi) tornano al chiamante così come sono.
 * Nei log finiscono solo operazione, status e durata: mai CSV, CF o email.
 */
export async function callAggregatorFn(
  operation: AggregatorFnOperation,
  body: FormData | string,
): Promise<AggregatorFnResult> {
  const baseUrl = serverEnv.AGGREGATOR_FN_URL;
  const key = serverEnv.AGGREGATOR_FN_KEY;

  if (!baseUrl || !key) {
    logServerError(
      new Error("AGGREGATOR_FN_URL/AGGREGATOR_FN_KEY non configurate"),
      "callAggregatorFn - missing configuration",
      { operation },
    );
    return errorResult(
      500,
      "CONFIGURATION_ERROR",
      "Servizio enti aggregatori non configurato.",
    );
  }

  const headers: Record<string, string> = { "x-functions-key": key };
  if (typeof body === "string") headers["Content-Type"] = "application/json";

  const startedAt = Date.now();
  let status: number;
  let responseBody: unknown;

  // Il timeout copre sia la richiesta sia la lettura del body: un errore in
  // una delle due fasi viene trattato allo stesso modo.
  try {
    const response = await fetch(
      `${baseUrl.replace(/\/+$/, "")}${PATHS[operation]}`,
      {
        method: "POST",
        headers,
        body,
        cache: "no-store",
        signal: AbortSignal.timeout(
          operation === "submit" ? SUBMIT_TIMEOUT_MS : PARSE_TIMEOUT_MS,
        ),
      },
    );
    status = response.status;
    const text = await response.text();
    try {
      responseBody = JSON.parse(text);
    } catch {
      responseBody = undefined;
    }
  } catch (error) {
    const timedOut =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");

    logServerError(error, "callAggregatorFn - request failed", {
      operation,
      timedOut,
      durationMs: Date.now() - startedAt,
    });

    // Sul submit la function potrebbe aver già inviato a Selfcare: l'esito è incerto.
    if (operation === "submit") {
      return errorResult(
        timedOut ? 504 : 502,
        "AGGREGATOR_FN_OUTCOME_UNKNOWN",
        OUTCOME_UNKNOWN_MESSAGE,
      );
    }

    return timedOut
      ? errorResult(
          504,
          "AGGREGATOR_FN_TIMEOUT",
          "Il servizio non ha risposto in tempo. Riprova più tardi.",
        )
      : errorResult(
          502,
          "AGGREGATOR_FN_UNAVAILABLE",
          "Servizio enti aggregatori non raggiungibile.",
        );
  }

  logger.info(
    {
      request: {
        method: "POST",
        path: PATHS[operation],
        statusCode: status,
      },
      info: {
        event: `aggregators.increment.${operation}`,
        metadata: { durationMs: Date.now() - startedAt },
      },
    },
    "callAggregatorFn - completed",
  );

  const isSuccess = status >= 200 && status < 300;
  const isRejection = status >= 400 && status < 500;

  // Rifiuto certo (4xx) ma senza l'errore del contratto (es. 401 per chiave
  // errata, 403 HTML dalle restrizioni di rete): nessun invio è avvenuto.
  // Non inoltro lo status originale, il browser lo leggerebbe come problema
  // della propria sessione.
  if (isRejection && !isFunctionError(responseBody)) {
    return errorResult(
      502,
      "AGGREGATOR_FN_REJECTED",
      "Il servizio enti aggregatori ha rifiutato la richiesta.",
      { fnStatus: status },
    );
  }

  if (
    isSuccess &&
    responseBody !== undefined &&
    !SUCCESS_SCHEMAS[operation].safeParse(responseBody).success
  ) {
    responseBody = undefined;
  }

  if (responseBody === undefined) {
    // Sul submit ogni esito illeggibile che non sia un rifiuto è incerto.
    if (operation === "submit") {
      return errorResult(
        502,
        "AGGREGATOR_FN_OUTCOME_UNKNOWN",
        OUTCOME_UNKNOWN_MESSAGE,
      );
    }
    return errorResult(
      502,
      "AGGREGATOR_FN_INVALID_RESPONSE",
      "Risposta non valida dal servizio enti aggregatori.",
    );
  }

  return { status, body: responseBody };
}

// Codici 4xx del contratto della function (ERROR_CODES in contract.ts): un 4xx
// con un altro codice viene dall'infrastruttura (chiave, rete), non dalla function.
const FUNCTION_REJECTION_CODES = new Set([
  "INVALID_CSV_STRUCTURE",
  "NO_VALID_ROWS",
  "INVALID_REQUEST",
  "FILE_TOO_LARGE",
  "DOUBLE_PROFILE_RUNBOOK_REQUIRED",
]);

function isFunctionError(body: unknown): boolean {
  return (
    typeof body === "object" &&
    body !== null &&
    "error" in body &&
    typeof body.error === "string" &&
    FUNCTION_REJECTION_CODES.has(body.error) &&
    "message" in body &&
    typeof body.message === "string"
  );
}
