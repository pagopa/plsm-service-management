// =============================================================================
// DIAGNOSTIC LOGGER - sessioni della aggregator function su Azure Blob Storage
//
// Stesso modello della CRM function (sm-crm-fn/_shared/services/diagnosticLogger.ts).
//
// Feature flag: DIAGNOSTIC_LOGGING_ENABLED=true
// Env: DIAGNOSTIC_STORAGE_CONNECTION_STRING, DIAGNOSTIC_STORAGE_CONTAINER
//      (in prod: storage plsmpitdiagst001, container aggr-diagnostics)
//
// Ogni operazione (parse, submit, ...) apre una sessione, ci accumula gli eventi
// (input ricevuto, chiamate verso Selfcare, esiti, errori) e a fine operazione la
// scrive come JSON. La scrittura non lancia mai: un errore dello storage non
// blocca la risposta al chiamante.
//
// Prima della scrittura i dati vengono ripuliti: chiavi e token oscurati del
// tutto, email, nomi e codici fiscali mascherati lasciando i primi caratteri.
//
// Struttura blob: {container}/{YYYY}/{MM}/{DD}/{operation}-{sessionId}.json
// =============================================================================

import { randomUUID } from "node:crypto";
import { BlobServiceClient } from "@azure/storage-blob";

export const DEFAULT_DIAGNOSTIC_CONTAINER = "aggr-diagnostics";

// -----------------------------------------------------------------------------
// Tipi
// -----------------------------------------------------------------------------

export type DiagnosticEventStatus = "info" | "ok" | "error";

export interface DiagnosticEvent {
  /** Numero progressivo, assegnato in automatico */
  sequence: number;
  /** Timestamp ISO 8601 dell'evento */
  timestamp: string;
  /** Nome dello step (es. "parseCsv", "selfcareIncrement") */
  step: string;
  status: DiagnosticEventStatus;
  /** Dettagli liberi: request, response, conteggi... (ripuliti in scrittura) */
  data?: unknown;
  durationMs?: number;
  error?: string;
}

export interface DiagnosticSession {
  sessionId: string;
  /** Operazione della function (es. "parse", "submit") */
  operation: string;
  startedAt: string;
  finishedAt?: string;
  /** Modalità di invio a Selfcare al momento dell'operazione */
  incrementMode: string;
  /** Input ricevuto dal chiamante */
  input: unknown;
  events: DiagnosticEvent[];
  /** Esito finale restituito al chiamante */
  result?: unknown;
  nextSequence: number;
}

// -----------------------------------------------------------------------------
// Feature flag
// -----------------------------------------------------------------------------

/**
 * true solo con DIAGNOSTIC_LOGGING_ENABLED=true. Letto a ogni chiamata:
 * basta cambiare l'app setting, senza rideploy.
 */
export function isDiagnosticEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env.DIAGNOSTIC_LOGGING_ENABLED?.toLowerCase() === "true";
}

// -----------------------------------------------------------------------------
// Sessione
// -----------------------------------------------------------------------------

export function createDiagnosticSession(
  operation: string,
  input: unknown,
  incrementMode: string,
): DiagnosticSession {
  return {
    sessionId: randomUUID(),
    operation,
    startedAt: new Date().toISOString(),
    incrementMode,
    input,
    events: [],
    nextSequence: 1,
  };
}

export function addDiagnosticEvent(
  session: DiagnosticSession,
  event: Omit<DiagnosticEvent, "sequence" | "timestamp">,
): void {
  session.events.push({
    ...event,
    sequence: session.nextSequence++,
    timestamp: new Date().toISOString(),
  });
}

export function finishDiagnosticSession(
  session: DiagnosticSession,
  result: unknown,
): void {
  session.result = result;
  session.finishedAt = new Date().toISOString();
}

// -----------------------------------------------------------------------------
// Pulizia dei dati sensibili
// -----------------------------------------------------------------------------

/** Campi oscurati del tutto: segreti, mai utili per il troubleshooting. */
const SECRET_FIELD_PATTERN =
  /(api[-_]?key|apikey|authorization|token|secret|password|ocp-apim|connection[-_]?string)/i;

/** Campi con dati personali: restano visibili solo i primi caratteri. */
const PERSONAL_FIELDS = new Set([
  "email",
  "mail",
  "name",
  "surname",
  "firstname",
  "lastname",
  "nome",
  "cognome",
  "taxcode",
  "fiscalcode",
  "codicefiscale",
  "cf",
]);

const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const CODICE_FISCALE_PATTERN =
  /\b[A-Z]{6}\d{2}[A-EHLMPR-T]\d{2}[A-Z]\d{3}[A-Z]\b/gi;

export const REDACTED = "***";

function maskText(value: string, visibleChars = 3): string {
  return `${value.slice(0, Math.min(visibleChars, value.length))}***`;
}

function maskEmail(value: string): string {
  const [localPart, domainPart] = value.split("@");
  if (!localPart || !domainPart) {
    return maskText(value);
  }
  const segments = domainPart.split(".");
  const maskedDomain = segments
    .map((segment, index) =>
      index === segments.length - 1 ? segment : maskText(segment),
    )
    .join(".");
  return `${maskText(localPart)}@${maskedDomain}`;
}

function sanitizeString(value: string, fieldName?: string): string {
  const field = fieldName?.toLowerCase().replace(/[-_\s]/g, "");
  if (fieldName && SECRET_FIELD_PATTERN.test(fieldName)) {
    return REDACTED;
  }
  if (field && PERSONAL_FIELDS.has(field)) {
    return field.includes("mail") ? maskEmail(value) : maskText(value);
  }
  return value
    .replace(EMAIL_PATTERN, (match) => maskEmail(match))
    .replace(CODICE_FISCALE_PATTERN, (match) => maskText(match, 6));
}

export function sanitizeDiagnosticValue(
  value: unknown,
  fieldName?: string,
  ancestors: object[] = [],
): unknown {
  if (fieldName && SECRET_FIELD_PATTERN.test(fieldName) && value != null) {
    return REDACTED;
  }
  if (typeof value === "string") {
    return sanitizeString(value, fieldName);
  }
  if (value instanceof Error) {
    return { name: value.name, message: sanitizeString(value.message) };
  }
  if (Array.isArray(value)) {
    if (ancestors.includes(value)) return "[Circular]";
    return value.map((item) =>
      sanitizeDiagnosticValue(item, undefined, [...ancestors, value]),
    );
  }
  if (value && typeof value === "object") {
    if (ancestors.includes(value)) return "[Circular]";
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, nested]) => [
        key,
        sanitizeDiagnosticValue(nested, key, [...ancestors, value]),
      ]),
    );
  }
  return value;
}

export function buildPersistedSession(
  session: DiagnosticSession,
): Omit<DiagnosticSession, "nextSequence"> {
  const { nextSequence: _nextSequence, ...rest } = session;
  return {
    ...rest,
    input: sanitizeDiagnosticValue(session.input, "input"),
    events: session.events.map((event) => ({
      ...event,
      data: sanitizeDiagnosticValue(event.data, "data"),
      error: event.error ? sanitizeString(event.error) : undefined,
    })),
    result: sanitizeDiagnosticValue(session.result, "result"),
  };
}

export function buildBlobName(session: DiagnosticSession): string {
  const date = new Date(session.startedAt);
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return `${yyyy}/${mm}/${dd}/${session.operation}-${session.sessionId}.json`;
}

// -----------------------------------------------------------------------------
// Scrittura su Blob Storage
// -----------------------------------------------------------------------------

/** Scrittore del blob, sostituibile nei test. */
export type BlobUploader = (
  connectionString: string,
  container: string,
  blobName: string,
  content: string,
) => Promise<void>;

const clientCache = new Map<string, BlobServiceClient>();

const azureBlobUploader: BlobUploader = async (
  connectionString,
  container,
  blobName,
  content,
) => {
  let client = clientCache.get(connectionString);
  if (!client) {
    client = BlobServiceClient.fromConnectionString(connectionString);
    clientCache.set(connectionString, client);
  }
  await client
    .getContainerClient(container)
    .getBlockBlobClient(blobName)
    .upload(content, Buffer.byteLength(content), {
      blobHTTPHeaders: { blobContentType: "application/json" },
    });
};

export type DiagnosticLog = {
  log: (message: string) => void;
  warn: (message: string) => void;
  error: (message: string) => void;
};

/**
 * Scrive la sessione se il flag è attivo. Non lancia mai: restituisce il nome
 * del blob scritto, oppure null se il logging è spento o la scrittura fallisce.
 * Il container deve esistere già (lo crea Terraform).
 */
export async function writeDiagnosticSession(
  session: DiagnosticSession,
  options: {
    env?: NodeJS.ProcessEnv;
    upload?: BlobUploader;
    logger?: DiagnosticLog;
  } = {},
): Promise<string | null> {
  const env = options.env ?? process.env;
  const upload = options.upload ?? azureBlobUploader;
  const logger = options.logger ?? console;

  if (!isDiagnosticEnabled(env)) {
    return null;
  }

  const connectionString = env.DIAGNOSTIC_STORAGE_CONNECTION_STRING;
  const container =
    env.DIAGNOSTIC_STORAGE_CONTAINER || DEFAULT_DIAGNOSTIC_CONTAINER;

  if (!connectionString) {
    logger.warn(
      "[DiagnosticLogger] DIAGNOSTIC_STORAGE_CONNECTION_STRING non configurata: sessione non scritta",
    );
    return null;
  }

  const blobName = buildBlobName(session);
  try {
    const content = JSON.stringify(buildPersistedSession(session), null, 2);
    await upload(connectionString, container, blobName, content);
    logger.log(`[DiagnosticLogger] Sessione scritta: ${container}/${blobName}`);
    return blobName;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error(
      `[DiagnosticLogger] Errore scrittura sessione ${session.sessionId}: ${message}`,
    );
    return null;
  }
}
