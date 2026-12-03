import type {
  HttpRequest,
  HttpResponseInit,
  InvocationContext,
} from "@azure/functions";
import { ConfigError, loadConfig } from "../_shared/config";
import { SubmitRequestSchema, type SubmitResponse } from "../_shared/contract";
import {
  addDiagnosticEvent,
  createDiagnosticSession,
  finishDiagnosticSession,
  writeDiagnosticSession,
  type DiagnosticSession,
} from "../_shared/diagnosticLogger";
import { errorResponse, zodIssues } from "../_shared/http";
import { sendIncrement } from "../_shared/selfcareClient";

/**
 * POST /api/v1/increment/submit: invia a Selfcare il payload confermato
 * dall'utente. Nessun retry automatico.
 */
export async function handler(
  request: HttpRequest,
  context: InvocationContext,
  fetchImpl: typeof fetch = fetch,
): Promise<HttpResponseInit> {
  const session = createDiagnosticSession(
    "submit",
    { invocationId: context.invocationId },
    process.env.AGGREGATOR_INCREMENT_MODE ?? "mock",
  );
  try {
    const response = await submit(request, context, session, fetchImpl);
    finishDiagnosticSession(session, {
      status: response.status,
      body: response.jsonBody,
    });
    return response;
  } catch (error) {
    addDiagnosticEvent(session, {
      step: "unexpected",
      status: "error",
      error: error instanceof Error ? error.message : String(error),
    });
    finishDiagnosticSession(session, { status: 500 });
    throw error;
  } finally {
    await writeDiagnosticSession(session, { logger: context });
  }
}

async function submit(
  request: HttpRequest,
  context: InvocationContext,
  session: DiagnosticSession,
  fetchImpl: typeof fetch,
): Promise<HttpResponseInit> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_REQUEST", "Il body non è un JSON valido");
  }

  const parsed = SubmitRequestSchema.safeParse(body);
  if (!parsed.success) {
    const issues = zodIssues(parsed.error.issues);
    addDiagnosticEvent(session, {
      step: "validateRequest",
      status: "error",
      data: { issues },
    });
    return errorResponse(
      "INVALID_REQUEST",
      "Payload non conforme al contratto",
      { issues },
    );
  }
  const { aggregatorId, payload } = parsed.data;
  const aggregates = payload.aggregates.length;
  session.input = parsed.data;

  let config;
  try {
    config = loadConfig();
  } catch (error) {
    // Configurazione rotta: è un problema nostro, non del chiamante
    const message =
      error instanceof ConfigError
        ? error.message
        : "Configurazione non valida";
    addDiagnosticEvent(session, {
      step: "loadConfig",
      status: "error",
      error: message,
    });
    context.error(`submit: ${message}`);
    return { status: 500, jsonBody: { error: "CONFIGURATION_ERROR", message } };
  }

  const started = Date.now();
  const result = await sendIncrement(
    payload,
    {
      ...config,
      timeoutMs: Number(process.env.SELC_INCREMENT_TIMEOUT_MS) || undefined,
      mockOutcome: process.env.AGGREGATOR_MOCK_OUTCOME,
    },
    fetchImpl,
  );
  const durationMs = Date.now() - started;

  // Nel log diagnostico va anche la risposta di Selfcare; nei log applicativi solo l'esito
  addDiagnosticEvent(session, {
    step: "selfcareIncrement",
    status:
      result.outcome === "sent" || result.outcome === "mocked" ? "ok" : "error",
    durationMs,
    data: {
      mode: config.incrementMode,
      url: config.incrementUrl,
      ...result,
    },
  });
  context.log(
    `submit: aggregatore ${aggregatorId}, ${aggregates} aggregati, esito ${result.outcome}` +
      ("selfcareStatus" in result ? ` (${result.selfcareStatus})` : "") +
      `, ${durationMs} ms`,
  );

  switch (result.outcome) {
    case "sent": {
      const ok: SubmitResponse = {
        status: "SENT",
        selfcareStatus: result.selfcareStatus,
        aggregates,
      };
      return { status: 200, jsonBody: ok };
    }
    case "mocked": {
      const ok: SubmitResponse = { status: "MOCKED", aggregates };
      return { status: 200, jsonBody: ok };
    }
    case "failed":
      return errorResponse(
        "SELC_INCREMENT_FAILED",
        `Selfcare ha risposto ${result.selfcareStatus}`,
        { selfcareStatus: result.selfcareStatus },
      );
    case "timeout":
      return errorResponse(
        "SELC_INCREMENT_TIMEOUT",
        "Selfcare non ha risposto in tempo: l'esito è incerto, verificare prima di rinviare",
        { timeoutMs: result.timeoutMs },
      );
  }
}
