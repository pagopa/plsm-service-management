"use server";

import { z } from "zod";
import { serverEnv } from "@/config/env";
import { hasCurrentPermission } from "@/lib/auth/dashboard-access";
import { logServerError } from "@/lib/logger/logger.server.helpers";

const OutcomeNotificationResponseSchema = z.object({
  io_message_id: z.string(),
});

const REQUIRED_PERMISSION = "firma.io.read";

export type OutcomeNotificationErrorCode =
  | "operator_not_authorized"
  | "bad_request"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "internal_error";

export type SendOutcomeNotificationResult =
  | { ok: true; messageId: string }
  | { ok: false; error: OutcomeNotificationErrorCode };

function mapStatusToError(status: number): OutcomeNotificationErrorCode {
  switch (status) {
    case 400:
      return "bad_request";
    case 401:
      return "unauthorized";
    case 403:
      return "forbidden";
    case 404:
      return "not_found";
    default:
      return "internal_error";
  }
}

export async function sendSignatureOutcomeNotification(
  signatureRequestId: string,
): Promise<SendOutcomeNotificationResult> {
  const id = signatureRequestId.trim();

  if (!id) {
    return { ok: false, error: "bad_request" };
  }

  try {
    if (!(await hasCurrentPermission(REQUIRED_PERMISSION))) {
      return { ok: false, error: "operator_not_authorized" };
    }
  } catch (error) {
    logServerError(
      error,
      "sendSignatureOutcomeNotification - permission check error",
    );
    return { ok: false, error: "internal_error" };
  }

  const apiKey = serverEnv.FE_SMCR_API_KEY_FIRMA_CON_IO_OUTCOME_NOTIFICATION;

  try {
    const response = await fetch(
      `https://api.io.pagopa.it/api/v1/sign/operational/signature-requests/${encodeURIComponent(id)}/outcome-notification`,
      {
        method: "POST",
        headers: {
          "Ocp-Apim-Subscription-Key": apiKey ?? "",
        },
        cache: "no-store",
      },
    );

    if (response.status !== 201) {
      logServerError(
        { status: response.status, body: await response.text() },
        "sendSignatureOutcomeNotification - unexpected status",
      );
      return { ok: false, error: mapStatusToError(response.status) };
    }

    const parsed = OutcomeNotificationResponseSchema.safeParse(
      await response.json(),
    );

    if (!parsed.success) {
      logServerError(
        parsed.error,
        "sendSignatureOutcomeNotification - invalid response body",
      );
      return { ok: false, error: "internal_error" };
    }

    return { ok: true, messageId: parsed.data.io_message_id };
  } catch (error) {
    logServerError(error, "sendSignatureOutcomeNotification - fetch error");
    return { ok: false, error: "internal_error" };
  }
}
