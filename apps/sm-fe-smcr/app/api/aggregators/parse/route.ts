import { jsonResponse } from "@/lib/be/http";

/** multipart/form-data: aggregatorId (string), file (CSV). */
export function POST() {
  return jsonResponse(
    { error: "NOT_IMPLEMENTED", message: "Anteprima CSV non ancora disponibile." },
    501,
  );
}
