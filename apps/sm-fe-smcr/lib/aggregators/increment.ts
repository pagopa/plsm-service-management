import { z } from "zod";

import clientLogger from "@/lib/logger/logger.client";

const PARSE_URL = "/api/aggregators/parse";
const SUBMIT_URL = "/api/aggregators/submit";

export const MAX_CSV_BYTES = 5 * 1024 * 1024;

export const CSV_COLUMNS = [
  "Codice Fiscale",
  "P.IVA",
  "Sede legale - Indirizzo",
  "PEC",
  "Ragione Sociale",
  "CAP",
  "Sede legale - Città",
  "Sede legale - Provincia (sigla)",
  "Codice Istat",
] as const;

export const CSV_COLUMN_IPA = "Cod IPA";

export const PARSE_ERROR_CODES = [
  // sm-aggregator-fn
  "INVALID_CSV_STRUCTURE",
  "NO_VALID_ROWS",
  "INVALID_REQUEST",
  "FILE_TOO_LARGE",
  "DOUBLE_PROFILE_RUNBOOK_REQUIRED",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "AGGREGATOR_NOT_FOUND",
  "AGGREGATOR_NOT_ON_SELFCARE",
  "SELFCARE_CHECK_FAILED",
  "CONFIGURATION_ERROR",
  "AGGREGATOR_FN_TIMEOUT",
  "AGGREGATOR_FN_UNAVAILABLE",
  "AGGREGATOR_FN_REJECTED",
  "AGGREGATOR_FN_INVALID_RESPONSE",
  "INTERNAL_ERROR",
  // browser: richiesta non partita
  "NETWORK_ERROR",
] as const;

export type ParseAggregatorIncrementErrorCode =
  (typeof PARSE_ERROR_CODES)[number];

const statsSchema = z.object({
  totalRows: z.number(),
  included: z.number(),
  duplicatesRemoved: z.number(),
  invalidRows: z.number(),
});

const invalidRowSchema = z.object({
  row: z.number(),
  missingFields: z.array(z.string()),
  invalidFields: z.array(z.object({ field: z.string(), reason: z.string() })),
});

const parseResponseSchema = z.object({
  payload: z.record(z.string(), z.unknown()),
  stats: statsSchema,
  invalidRows: z.array(invalidRowSchema),
  confirmationToken: z.string().min(1),
});

const errorResponseSchema = z.object({
  error: z.enum(PARSE_ERROR_CODES).catch("INTERNAL_ERROR"),
  details: z
    .object({
      /** INVALID_CSV_STRUCTURE */
      missingColumns: z.array(z.string()),
      /** NO_VALID_ROWS */
      invalidRows: z.array(invalidRowSchema),
    })
    .partial()
    .optional()
    .catch(undefined),
});

const payloadUserSchema = z.object({
  taxCode: z.string(),
  name: z.string(),
  surname: z.string(),
  email: z.string(),
  role: z.string(),
});

const payloadAggregateSchema = z.object({
  taxCode: z.string(),
  vatNumber: z.string(),
  description: z.string(),
  digitalAddress: z.string(),
  address: z.string(),
  zipCode: z.string(),
  city: z.string(),
  county: z.string(),
  istatCode: z.string(),
  origin: z.string(),
  originId: z.string(),
});

const payloadPreviewSchema = z.object({
  productId: z.string(),
  users: z.array(payloadUserSchema),
  aggregates: z.array(payloadAggregateSchema),
  institution: z.object({
    description: z.string(),
    taxCode: z.string(),
    institutionType: z.string(),
    origin: z.string(),
    originId: z.string(),
    digitalAddress: z.string(),
    address: z.string(),
    zipCode: z.string(),
    city: z.string(),
    county: z.string(),
    country: z.string(),
    istatCode: z.string(),
  }),
  billing: z.object({
    vatNumber: z.string(),
    recipientCode: z.string(),
  }),
});

export type IncrementPayloadPreview = z.infer<typeof payloadPreviewSchema>;
export type IncrementPayloadAggregate =
  IncrementPayloadPreview["aggregates"][number];

/**
 * null se il payload non ha la forma attesa: resta visibile solo il JSON e
 * l'invio è bloccato.
 */
export function toPayloadPreview(
  payload: Record<string, unknown>,
): IncrementPayloadPreview | null {
  const parsed = payloadPreviewSchema.safeParse(payload);
  if (parsed.success) return parsed.data;

  void clientLogger.warn(
    { error: parsed.error },
    "toPayloadPreview - unexpected payload",
  );
  return null;
}

export type IncrementStats = z.infer<typeof statsSchema>;
export type InvalidRow = z.infer<typeof invalidRowSchema>;
export type IncrementParseResponse = z.infer<typeof parseResponseSchema>;
export type ParseIncrementErrorDetails = NonNullable<
  z.infer<typeof errorResponseSchema>["details"]
>;

export type ParseAggregatorIncrementResult =
  | { ok: true; data: IncrementParseResponse }
  | {
      ok: false;
      error: ParseAggregatorIncrementErrorCode;
      details?: ParseIncrementErrorDetails;
    };

/**
 * Invia il CSV al raccordo per l'anteprima del payload. Gli errori della route
 * tornano come codici; un errore di rete arriva come NETWORK_ERROR.
 */
export async function parseAggregatorIncrement(
  aggregatorId: number,
  file: File,
): Promise<ParseAggregatorIncrementResult> {
  const formData = new FormData();
  formData.append("aggregatorId", String(aggregatorId));
  formData.append("file", file);

  let response: Response;
  try {
    response = await fetch(PARSE_URL, { method: "POST", body: formData });
  } catch {
    return { ok: false, error: "NETWORK_ERROR" };
  }

  const body: unknown = await response.json().catch(() => undefined);

  if (response.ok) {
    const parsed = parseResponseSchema.safeParse(body);
    if (parsed.success) return { ok: true, data: parsed.data };

    void clientLogger.error(
      { error: parsed.error, info: { metadata: { aggregatorId } } },
      "parseAggregatorIncrement - invalid response",
    );
    return { ok: false, error: "INTERNAL_ERROR" };
  }

  const failure = errorResponseSchema.safeParse(body);
  return failure.success
    ? { ok: false, error: failure.data.error, details: failure.data.details }
    : { ok: false, error: "INTERNAL_ERROR" };
}

export const SUBMIT_ERROR_CODES = [
  "UNAUTHORIZED",
  "FORBIDDEN",
  "INVALID_REQUEST",
  "CONFIRMATION_EXPIRED",
  "CONFIRMATION_INVALID",
  "SUBMISSION_IN_PROGRESS",
  "ALREADY_SUBMITTED",
  "SUBMISSION_OUTCOME_UNKNOWN",
  "CONFIGURATION_ERROR",
  "AGGREGATOR_FN_REJECTED",
  "SELC_INCREMENT_FAILED",
  "SELC_INCREMENT_TIMEOUT",
  "AGGREGATOR_FN_OUTCOME_UNKNOWN",
  // Anche un codice sconosciuto o un body illeggibile: l'esito non è certo.
  "INTERNAL_ERROR",
  // browser: la richiesta potrebbe essere comunque arrivata al server
  "NETWORK_ERROR",
] as const;

export type SubmitAggregatorIncrementErrorCode =
  (typeof SUBMIT_ERROR_CODES)[number];

const submitResponseSchema = z.object({
  status: z.enum(["SENT", "MOCKED"]),
  aggregates: z.number(),
});

const submitErrorResponseSchema = z.object({
  error: z.enum(SUBMIT_ERROR_CODES).catch("INTERNAL_ERROR"),
  details: z
    .object({
      /** SELC_INCREMENT_FAILED */
      selfcareStatus: z.number(),
    })
    .partial()
    .optional()
    .catch(undefined),
});

export type IncrementSubmitResponse = z.infer<typeof submitResponseSchema>;

export type SubmitAggregatorIncrementResult =
  | { ok: true; data: IncrementSubmitResponse }
  | {
      ok: false;
      error: SubmitAggregatorIncrementErrorCode;
      selfcareStatus?: number;
    };

/**
 * Invia a Selfcare il payload dell'anteprima, identico a come l'ha restituito
 * il parse insieme al suo token. Una sola chiamata, mai ripetuta in automatico:
 * un secondo invio può produrre un doppio increment.
 */
export async function submitAggregatorIncrement(
  aggregatorId: number,
  { payload, confirmationToken }: IncrementParseResponse,
): Promise<SubmitAggregatorIncrementResult> {
  let response: Response;
  try {
    response = await fetch(SUBMIT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        aggregatorId: String(aggregatorId),
        payload,
        confirmationToken,
      }),
    });
  } catch {
    return { ok: false, error: "NETWORK_ERROR" };
  }

  const body: unknown = await response.json().catch(() => undefined);

  if (response.ok) {
    const parsed = submitResponseSchema.safeParse(body);
    if (parsed.success) return { ok: true, data: parsed.data };

    void clientLogger.error(
      { error: parsed.error, info: { metadata: { aggregatorId } } },
      "submitAggregatorIncrement - invalid response",
    );
    return { ok: false, error: "INTERNAL_ERROR" };
  }

  const failure = submitErrorResponseSchema.safeParse(body);
  return failure.success
    ? {
        ok: false,
        error: failure.data.error,
        selfcareStatus: failure.data.details?.selfcareStatus,
      }
    : { ok: false, error: "INTERNAL_ERROR" };
}
