import { jsonResponse } from "@/lib/be/http";

/** application/json: { aggregatorId: string, payload: IncrementPayload }. */
export function POST() {
  return jsonResponse(
    { error: "NOT_IMPLEMENTED", message: "Invio increment non ancora disponibile." },
    501,
  );
}
