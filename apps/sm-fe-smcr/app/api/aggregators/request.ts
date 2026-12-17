import { z } from "zod";

import { hasCurrentPermission } from "@/lib/auth/dashboard-access";
import { getServerSession } from "@/lib/auth/server";
import { jsonResponse } from "@/lib/be/http";

// L'ID viaggia come stringa, ma nel DB è un integer PostgreSQL.
export const aggregatorIdSchema = z
  .string()
  .regex(/^[1-9]\d*$/)
  .refine((id) => Number(id) <= 2_147_483_647);

export async function checkOnboardingAccess(): Promise<Response | null> {
  try {
    if (!(await getServerSession())) {
      return jsonResponse(
        { error: "UNAUTHORIZED", message: "Autenticazione richiesta." },
        401,
      );
    }

    if (!(await hasCurrentPermission("onboarding.read"))) {
      return jsonResponse(
        { error: "FORBIDDEN", message: "Permessi insufficienti." },
        403,
      );
    }

    return null;
  } catch {
    return jsonResponse(
      {
        error: "INTERNAL_ERROR",
        message: "Verifica dei permessi non riuscita.",
      },
      500,
    );
  }
}

export function invalidRequest(message: string) {
  return jsonResponse({ error: "INVALID_REQUEST", message }, 400);
}

export function notFound() {
  return jsonResponse(
    { error: "AGGREGATOR_NOT_FOUND", message: "Ente aggregatore non trovato." },
    404,
  );
}

export function internalError(message: string) {
  return jsonResponse({ error: "INTERNAL_ERROR", message }, 500);
}
