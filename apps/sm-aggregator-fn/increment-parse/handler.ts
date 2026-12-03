import type {
  HttpRequest,
  HttpResponseInit,
  InvocationContext,
} from "@azure/functions";
import { ParseFieldsSchema } from "../_shared/contract";
import {
  addDiagnosticEvent,
  createDiagnosticSession,
  finishDiagnosticSession,
  writeDiagnosticSession,
  type DiagnosticSession,
} from "../_shared/diagnosticLogger";
import { errorResponse, zodIssues } from "../_shared/http";
import {
  buildIncrementPreview,
  CsvStructureError,
  NoValidRowsError,
} from "../_shared/increment";

export const MAX_CSV_BYTES = 5 * 1024 * 1024;

/**
 * POST /api/v1/increment/parse (multipart: aggregator, doubleProfile, file).
 * Restituisce l'anteprima del payload. Non chiama mai Selfcare.
 */
export async function handler(
  request: HttpRequest,
  context: InvocationContext,
): Promise<HttpResponseInit> {
  const session = createDiagnosticSession(
    "parse",
    { invocationId: context.invocationId },
    process.env.AGGREGATOR_INCREMENT_MODE ?? "mock",
  );
  try {
    const response = await parse(request, context, session);
    finishDiagnosticSession(session, {
      status: response.status,
      body: response.jsonBody,
    });
    return response;
  } catch (error) {
    // Errore inatteso: lo registro nella sessione e lascio rispondere 500 al runtime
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

async function parse(
  request: HttpRequest,
  context: InvocationContext,
  session: DiagnosticSession,
): Promise<HttpResponseInit> {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    addDiagnosticEvent(session, { step: "readForm", status: "error" });
    return errorResponse(
      "INVALID_REQUEST",
      "Richiesta multipart/form-data non leggibile",
    );
  }

  const file = form.get("file");
  if (!file || typeof file === "string") {
    return errorResponse("INVALID_REQUEST", "Manca il file CSV (campo 'file')");
  }
  if (file.size > MAX_CSV_BYTES) {
    addDiagnosticEvent(session, {
      step: "readForm",
      status: "error",
      data: { fileName: file.name, fileSize: file.size },
    });
    return errorResponse("FILE_TOO_LARGE", "Il file supera i 5 MB", {
      maxBytes: MAX_CSV_BYTES,
    });
  }

  let aggregatorJson: unknown;
  try {
    aggregatorJson = JSON.parse(String(form.get("aggregator") ?? ""));
  } catch {
    return errorResponse(
      "INVALID_REQUEST",
      "Il campo 'aggregator' non è un JSON valido",
    );
  }
  const doubleProfileRaw = String(form.get("doubleProfile") ?? "");
  const fields = ParseFieldsSchema.safeParse({
    aggregator: aggregatorJson,
    doubleProfile:
      doubleProfileRaw === "true"
        ? true
        : doubleProfileRaw === "false"
          ? false
          : undefined,
  });
  if (!fields.success) {
    const issues = zodIssues(fields.error.issues);
    addDiagnosticEvent(session, {
      step: "validateFields",
      status: "error",
      data: { issues },
    });
    return errorResponse(
      "INVALID_REQUEST",
      "Dati dell'aggregatore non validi",
      { issues },
    );
  }
  const { aggregator, doubleProfile } = fields.data;

  session.input = {
    aggregator,
    doubleProfile,
    fileName: file.name,
    fileSize: file.size,
  };

  if (doubleProfile) {
    addDiagnosticEvent(session, { step: "doubleProfile", status: "error" });
    context.warn(
      `parse: aggregatore ${aggregator.id} con doppio profilo, runbook AR richiesto`,
    );
    return errorResponse(
      "DOUBLE_PROFILE_RUNBOOK_REQUIRED",
      "L'ente ha un doppio profilo: applicare il runbook AR prima dell'increment",
    );
  }

  const started = Date.now();
  try {
    const result = buildIncrementPreview(aggregator, await file.text());
    addDiagnosticEvent(session, {
      step: "buildPayload",
      status: "ok",
      durationMs: Date.now() - started,
      data: { stats: result.stats, invalidRows: result.invalidRows },
    });
    context.log(
      `parse: aggregatore ${aggregator.id}, ${result.stats.included}/${result.stats.totalRows} righe incluse, ` +
        `${result.stats.duplicatesRemoved} duplicati, ${result.stats.invalidRows} scartate`,
    );
    return { status: 200, jsonBody: result };
  } catch (error) {
    if (error instanceof CsvStructureError) {
      addDiagnosticEvent(session, {
        step: "readCsv",
        status: "error",
        error: error.message,
        data: error.details,
      });
      return errorResponse(
        "INVALID_CSV_STRUCTURE",
        error.message,
        error.details,
      );
    }
    if (error instanceof NoValidRowsError) {
      addDiagnosticEvent(session, {
        step: "buildPayload",
        status: "error",
        data: error.result,
      });
      return errorResponse("NO_VALID_ROWS", error.message, { ...error.result });
    }
    throw error;
  }
}
