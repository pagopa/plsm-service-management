import { z } from "zod";
import { isValidTaxCode } from "./taxCode";

/**
 * Contratto di /parse e /submit (SMION-928), condiviso con il raccordo FE (SMION-932).
 * Fonte di verità per i tipi: openapi.yaml lo descrive per chi non legge TypeScript.
 *
 * I nomi dei campi del payload sono quelli dell'API Selfcare
 * POST /external/internal/v1/onboarding/aggregation/increment (vedi Confluence ISM
 * "Increment Ente aggregato" e increment_finale.py).
 */

// ─── Ente aggregatore (letto dal FE dal suo DB, tabelle di SMION-920) ────────

export const AggregatorUserSchema = z.object({
  taxCode: z.string().min(1),
  name: z.string().min(1),
  surname: z.string().min(1),
  email: z.email(),
  role: z.enum(["MANAGER", "DELEGATE"]),
});

export const AggregatorSchema = z.object({
  id: z.string().min(1),
  description: z.string().min(1),
  taxCode: z.string().min(1),
  institutionType: z.string().min(1), // es. "PA", "GPU"
  origin: z.enum(["IPA", "SELC"]), // "IPA" per il MIM, "SELC" per gli altri
  originId: z.string().min(1),
  address: z.string().min(1),
  city: z.string().min(1),
  zipCode: z.string().min(1),
  county: z.string().length(2),
  country: z.string().length(2),
  digitalAddress: z.string().min(1),
  istatCode: z.string().min(1),
  // 6 caratteri (codice univoco ufficio PA, es. MIM) o 7 (codice SDI dei GPU)
  recipientCode: z.string().min(6).max(7),
  vatNumber: z.string().min(1),
  users: z.array(AggregatorUserSchema).min(1),
});

// ─── Payload verso Selfcare ──────────────────────────────────────────────────

export const AggregateSchema = z.object({
  taxCode: z.string().refine(isValidTaxCode, "Codice Fiscale non valido"),
  vatNumber: z.string(),
  address: z.string(),
  digitalAddress: z.string(),
  description: z.string(),
  originId: z.string(),
  origin: z.string(),
  zipCode: z.string(),
  city: z.string(),
  county: z.string(),
  istatCode: z.string(),
  geographicTaxonomies: z.array(z.unknown()),
  users: z.array(z.unknown()),
});

export const IncrementPayloadSchema = z.object({
  productId: z.literal("prod-pagopa"),
  users: z.array(AggregatorUserSchema).min(1),
  aggregates: z.array(AggregateSchema).min(1),
  isAggregator: z.literal(true),
  signContract: z.literal(true),
  institution: z.object({
    institutionType: z.string(),
    taxCode: z.string(),
    origin: z.string(),
    originId: z.string(),
    city: z.string(),
    country: z.string(),
    county: z.string(),
    description: z.string(),
    digitalAddress: z.string(),
    address: z.string(),
    zipCode: z.string(),
    istatCode: z.string(),
    geographicTaxonomies: z.array(z.unknown()),
  }),
  billing: z.object({
    vatNumber: z.string(),
    recipientCode: z.string(),
    publicServices: z.literal(true),
  }),
});

// ─── CSV degli aggregati ─────────────────────────────────────────────────────

/** Colonne che il CSV deve avere (intestazioni, dopo trim). */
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

/** Colonna in più richiesta quando l'aggregatore ha origin "IPA" (MIM). */
export const CSV_COLUMN_IPA = "Cod IPA";

/**
 * Colonne che non possono essere vuote in una riga (proposta, da confermare).
 * Lo script controllava solo il Codice Fiscale. P.IVA e Codice Istat possono restare vuoti.
 */
export const CSV_REQUIRED_VALUES = [
  "Codice Fiscale",
  "Ragione Sociale",
  "PEC",
  "Sede legale - Indirizzo",
  "Sede legale - Città",
  "Sede legale - Provincia (sigla)",
  "CAP",
] as const;

// ─── /parse ──────────────────────────────────────────────────────────────────
// Request: multipart/form-data con tre parti
//   - aggregator: JSON di AggregatorSchema
//   - doubleProfile: "true" | "false", esito del check fatto dal FE (SMION-921)
//   - file: il CSV (utf-8, BOM accettato)

export const ParseFieldsSchema = z.object({
  aggregator: AggregatorSchema,
  doubleProfile: z.boolean(),
});

export const InvalidRowSchema = z.object({
  /** Numero di riga nel file, intestazione = riga 1. */
  row: z.number().int().positive(),
  /** Colonne obbligatorie vuote. */
  missingFields: z.array(z.string()),
  /** Valori presenti ma non validi; il valore non viene restituito. */
  invalidFields: z.array(
    z.object({
      field: z.string(),
      reason: z.enum(["TAX_CODE_FORMAT", "TAX_CODE_CHECKSUM"]),
    }),
  ),
});

export const ParseResponseSchema = z.object({
  payload: IncrementPayloadSchema,
  stats: z.object({
    totalRows: z.number().int().nonnegative(),
    included: z.number().int().nonnegative(),
    duplicatesRemoved: z.number().int().nonnegative(),
    invalidRows: z.number().int().nonnegative(),
  }),
  invalidRows: z.array(InvalidRowSchema),
});

// ─── /submit ─────────────────────────────────────────────────────────────────

export const SubmitRequestSchema = z.object({
  aggregatorId: z.string().min(1),
  payload: IncrementPayloadSchema,
});

export const SubmitResponseSchema = z.object({
  /** SENT = inviato a Selfcare; MOCKED = modalità mock, nessuna chiamata esterna. */
  status: z.enum(["SENT", "MOCKED"]),
  selfcareStatus: z.number().int().optional(),
  aggregates: z.number().int().nonnegative(),
});

// ─── Errori ──────────────────────────────────────────────────────────────────

export const ERROR_CODES = {
  /** 400: CSV illeggibile, vuoto o con colonne mancanti (details.missingColumns). */
  INVALID_CSV_STRUCTURE: 400,
  /** 400: nessuna riga valida dopo deduplica e controllo dei campi. */
  NO_VALID_ROWS: 400,
  /** 400: dati dell'aggregatore o payload non conformi allo schema. */
  INVALID_REQUEST: 400,
  /** 413: file oltre il limite. */
  FILE_TOO_LARGE: 413,
  /** 409: ente con doppio profilo, va applicato il runbook AR prima dell'increment. */
  DOUBLE_PROFILE_RUNBOOK_REQUIRED: 409,
  /** 502: Selfcare ha risposto con un errore (details.selfcareStatus). */
  SELC_INCREMENT_FAILED: 502,
  /** 504: Selfcare non ha risposto entro il timeout. */
  SELC_INCREMENT_TIMEOUT: 504,
  /** 500: configurazione della function non valida, nessuna chiamata a Selfcare. */
  CONFIGURATION_ERROR: 500,
} as const;

export type ErrorCode = keyof typeof ERROR_CODES;

export const ErrorResponseSchema = z.object({
  error: z.enum(Object.keys(ERROR_CODES) as [ErrorCode, ...ErrorCode[]]),
  message: z.string(),
  details: z.record(z.string(), z.unknown()).optional(),
});

export type AggregatorUser = z.infer<typeof AggregatorUserSchema>;
export type Aggregator = z.infer<typeof AggregatorSchema>;
export type Aggregate = z.infer<typeof AggregateSchema>;
export type IncrementPayload = z.infer<typeof IncrementPayloadSchema>;
export type ParseResponse = z.infer<typeof ParseResponseSchema>;
export type SubmitRequest = z.infer<typeof SubmitRequestSchema>;
export type SubmitResponse = z.infer<typeof SubmitResponseSchema>;
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;
