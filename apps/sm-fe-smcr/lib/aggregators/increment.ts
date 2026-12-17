import { z } from "zod";

import clientLogger from "@/lib/logger/logger.client";

const PARSE_URL = "/api/aggregators/parse";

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
