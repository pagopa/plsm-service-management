import { z } from "zod";

import {
  hashPayload,
  verifyIncrementToken,
} from "@/lib/aggregators/increment-token";
import { jsonResponse } from "@/lib/be/http";
import { callAggregatorFn } from "@/lib/services/aggregator-fn.service";
import {
  acquireSubmission,
  type BlockingStatus,
  completeSubmission,
} from "@/lib/services/increment-submissions.service";

import {
  aggregatorIdSchema,
  checkOnboardingAccess,
  internalError,
  invalidRequest,
} from "../request";

const BLOCKED_RESPONSES: Record<
  BlockingStatus,
  { error: string; message: string }
> = {
  IN_PROGRESS: {
    error: "SUBMISSION_IN_PROGRESS",
    message: "Invio di questo increment già in corso.",
  },
  SENT: {
    error: "ALREADY_SUBMITTED",
    message: "Questo increment è già stato inviato a Selfcare.",
  },
  UNKNOWN: {
    error: "SUBMISSION_OUTCOME_UNKNOWN",
    message:
      "Un invio precedente di questo increment ha esito incerto: verifica su Selfcare prima di procedere.",
  },
};

// La struttura del payload la valida la function; che sia proprio quello
// costruito dal parse lo garantisce il confirmationToken.
const submitRequestSchema = z.object({
  aggregatorId: aggregatorIdSchema,
  payload: z
    .record(z.string(), z.unknown())
    .refine((value) => Object.keys(value).length > 0),
  confirmationToken: z.string().min(1),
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
    return invalidRequest(
      "ID dell'ente aggregatore, payload o token di conferma non validi.",
    );
  }

  const { aggregatorId, payload, confirmationToken } = parsed.data;
  const token = verifyIncrementToken(confirmationToken, aggregatorId, payload);
  if (!token.ok) {
    return token.error === "EXPIRED_TOKEN"
      ? jsonResponse(
          {
            error: "CONFIRMATION_EXPIRED",
            message: "Anteprima scaduta: ricarica il CSV e conferma di nuovo.",
          },
          409,
        )
      : jsonResponse(
          {
            error: "CONFIRMATION_INVALID",
            message:
              "Il payload non corrisponde all'anteprima confermata: ricarica il CSV.",
          },
          409,
        );
  }

  // Una sola richiesta per payload arriva alla function (doppio clic, più
  // istanze o slot): la prenotazione è atomica sul DB.
  const submission = await acquireSubmission(
    Number(aggregatorId),
    hashPayload(payload),
  );
  if (!submission.ok) {
    return submission.error === "blocked"
      ? jsonResponse(BLOCKED_RESPONSES[submission.status], 409)
      : internalError("Registrazione dell'invio non riuscita.");
  }

  // Nessun retry: un secondo invio può produrre un doppio increment.
  const result = await callAggregatorFn(
    "submit",
    JSON.stringify({ aggregatorId, payload }),
  );
  await completeSubmission(submission.id, result);

  return jsonResponse(result.body, result.status);
}
