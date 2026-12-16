import { createIncrementToken } from "@/lib/aggregators/increment-token";
import { jsonResponse } from "@/lib/be/http";
import { callAggregatorFn } from "@/lib/services/aggregator-fn.service";
import {
  checkSelfcareUniqueness,
  readIncrementAggregator,
} from "@/lib/services/aggregators.service";

import {
  aggregatorIdSchema,
  checkOnboardingAccess,
  internalError,
  invalidRequest,
  notFound,
} from "../request";

const MAX_CSV_BYTES = 5 * 1024 * 1024;

export async function POST(request: Request) {
  const accessError = await checkOnboardingAccess();
  if (accessError) return accessError;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return invalidRequest("Richiesta multipart/form-data non valida.");
  }

  const aggregatorId = aggregatorIdSchema.safeParse(form.get("aggregatorId"));
  if (!aggregatorId.success) {
    return invalidRequest("ID dell'ente aggregatore non valido.");
  }

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return invalidRequest("Il file CSV è mancante o vuoto.");
  }
  if (file.size > MAX_CSV_BYTES) {
    return jsonResponse(
      {
        error: "FILE_TOO_LARGE",
        message: "Il file supera i 5 MB",
        details: { maxBytes: MAX_CSV_BYTES },
      },
      413,
    );
  }

  const id = Number(aggregatorId.data);
  const aggregator = await readIncrementAggregator(id);
  if (!aggregator.ok) {
    return aggregator.error === "aggregator_not_found"
      ? notFound()
      : internalError("Lettura dell'ente aggregatore non riuscita.");
  }

  // Il doppio profilo si ricalcola qui su Selfcare (SMION-921): il valore del
  // browser non conta. Il flag del DB è un override manuale che lo forza a true.
  const uniqueness = await checkSelfcareUniqueness(
    id,
    aggregator.aggregator.taxCode,
  );
  if (!uniqueness.ok) {
    return uniqueness.error === "selfcare_error"
      ? jsonResponse(
          {
            error: "SELFCARE_CHECK_FAILED",
            message: "Verifica dell'ente aggregatore su Selfcare non riuscita.",
          },
          502,
        )
      : internalError("Verifica dell'ente aggregatore non riuscita.");
  }
  if (uniqueness.status === "not_on_selfcare") {
    return jsonResponse(
      {
        error: "AGGREGATOR_NOT_ON_SELFCARE",
        message:
          "L'ente aggregatore non risulta su Selfcare: increment non possibile.",
      },
      409,
    );
  }

  const fnForm = new FormData();
  fnForm.append("aggregator", JSON.stringify(aggregator.aggregator));
  fnForm.append(
    "doubleProfile",
    String(
      uniqueness.status === "double_profile" || aggregator.hasDoubleProfile,
    ),
  );
  fnForm.append("file", file, file.name);

  const result = await callAggregatorFn("parse", fnForm);

  // Solo un'anteprima riuscita riceve il token che sblocca /submit.
  if (result.status === 200 && isParseResponse(result.body)) {
    return jsonResponse({
      ...result.body,
      confirmationToken: createIncrementToken(
        aggregatorId.data,
        result.body.payload,
      ),
    });
  }

  return jsonResponse(result.body, result.status);
}

function isParseResponse(
  body: unknown,
): body is { payload: Record<string, unknown> } {
  return (
    typeof body === "object" &&
    body !== null &&
    "payload" in body &&
    typeof body.payload === "object" &&
    body.payload !== null
  );
}
