import { z } from "zod";

import { jsonResponse } from "@/lib/be/http";

import {
  aggregatorIdSchema,
  checkOnboardingAccess,
  invalidRequest,
} from "../request";

// La validazione dei singoli campi dell'increment spetta alla Function.
const submitRequestSchema = z.object({
  aggregatorId: aggregatorIdSchema,
  payload: z
    .record(z.string(), z.unknown())
    .refine((value) => Object.keys(value).length > 0),
});

export async function POST(request: Request) {
  const accessError = await checkOnboardingAccess();
  if (accessError) return accessError;

  const contentType = request.headers.get("content-type")?.split(";")[0];
  if (contentType?.trim().toLowerCase() !== "application/json") {
    return invalidRequest("È richiesto un body application/json.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return invalidRequest("Il body non è un JSON valido.");
  }

  const parsed = submitRequestSchema.safeParse(body);
  if (!parsed.success) {
    return invalidRequest("ID dell'ente aggregatore o payload non valido.");
  }

  return jsonResponse(
    { error: "NOT_IMPLEMENTED", message: "Invio increment non ancora disponibile." },
    501,
  );
}
