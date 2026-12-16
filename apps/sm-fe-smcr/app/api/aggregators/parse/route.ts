import { jsonResponse } from "@/lib/be/http";

import {
  aggregatorIdSchema,
  checkOnboardingAccess,
  invalidRequest,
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

  return jsonResponse(
    { error: "NOT_IMPLEMENTED", message: "Anteprima CSV non ancora disponibile." },
    501,
  );
}
