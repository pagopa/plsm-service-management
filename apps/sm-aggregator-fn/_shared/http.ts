import type { HttpResponseInit } from "@azure/functions";
import { ERROR_CODES, type ErrorCode, type ErrorResponse } from "./contract";

/** Risposta d'errore del contratto: status preso da ERROR_CODES. */
export function errorResponse(
  error: ErrorCode,
  message: string,
  details?: Record<string, unknown>,
): HttpResponseInit {
  const body: ErrorResponse = {
    error,
    message,
    ...(details ? { details } : {}),
  };
  return { status: ERROR_CODES[error], jsonBody: body };
}

/** Messaggi zod senza valori: solo percorso e problema. */
export function zodIssues(
  issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }>,
): string[] {
  return issues.map(
    (issue) => `${issue.path.map(String).join(".")}: ${issue.message}`,
  );
}
