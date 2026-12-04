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

export type ValidationIssue = {
  path: Array<string | number>;
  message: string;
};

/** Problemi zod senza valori: solo percorso (strutturato) e messaggio. */
export function zodIssues(
  issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }>,
): ValidationIssue[] {
  return issues.map((issue) => ({
    path: issue.path.map((key) =>
      typeof key === "number" ? key : String(key),
    ),
    message: issue.message,
  }));
}
