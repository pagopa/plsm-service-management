import {
  addDiagnosticEvent,
  buildBlobName,
  buildPersistedSession,
  createDiagnosticSession,
  finishDiagnosticSession,
  isDiagnosticEnabled,
  REDACTED,
  writeDiagnosticSession,
  type BlobUploader,
} from "../_shared/diagnosticLogger";

const enabledEnv = {
  DIAGNOSTIC_LOGGING_ENABLED: "true",
  DIAGNOSTIC_STORAGE_CONNECTION_STRING: "conn-finta",
  DIAGNOSTIC_STORAGE_CONTAINER: "aggr-diagnostics",
};

const silentLogger = { log: jest.fn(), warn: jest.fn(), error: jest.fn() };

function sampleSession() {
  const session = createDiagnosticSession(
    "submit",
    {
      aggregatorId: "agg-1",
      users: [
        {
          name: "Mario",
          surname: "Rossi",
          taxCode: "RSSMRA80A01H501U",
          email: "mario.rossi@example.it",
        },
      ],
    },
    "mock",
  );
  addDiagnosticEvent(session, {
    step: "selfcareIncrement",
    status: "ok",
    durationMs: 12,
    data: {
      headers: { "Ocp-Apim-Subscription-Key": "chiave-segreta" },
      note: "inviato per RSSMRA80A01H501U a mario.rossi@example.it",
    },
  });
  finishDiagnosticSession(session, { sent: 1 });
  return session;
}

describe("isDiagnosticEnabled", () => {
  it("è attivo solo con true (case insensitive)", () => {
    expect(isDiagnosticEnabled({ DIAGNOSTIC_LOGGING_ENABLED: "TRUE" })).toBe(
      true,
    );
    expect(isDiagnosticEnabled({ DIAGNOSTIC_LOGGING_ENABLED: "false" })).toBe(
      false,
    );
    expect(isDiagnosticEnabled({})).toBe(false);
  });
});

describe("sessione diagnostica", () => {
  it("numera gli eventi in ordine e chiude la sessione", () => {
    const session = sampleSession();
    addDiagnosticEvent(session, { step: "altro", status: "info" });
    expect(session.events.map((e) => e.sequence)).toEqual([1, 2]);
    expect(session.finishedAt).toBeDefined();
    expect(session.result).toEqual({ sent: 1 });
  });

  it("mette operazione e data nel nome del blob", () => {
    const session = sampleSession();
    session.startedAt = "2026-12-01T10:00:00.000Z";
    expect(buildBlobName(session)).toBe(
      `2026/12/01/submit-${session.sessionId}.json`,
    );
  });
});

describe("pulizia dei dati sensibili", () => {
  it("oscura le chiavi e maschera dati personali e codici fiscali", () => {
    const persisted = JSON.stringify(buildPersistedSession(sampleSession()));
    expect(persisted).not.toContain("chiave-segreta");
    expect(persisted).toContain(REDACTED);
    expect(persisted).not.toContain("RSSMRA80A01H501U");
    expect(persisted).not.toContain("mario.rossi@example.it");
    expect(persisted).not.toContain("Rossi");
    expect(persisted).toContain("agg-1");
    expect(persisted).not.toContain("nextSequence");
  });

  it("gestisce i riferimenti circolari", () => {
    const session = createDiagnosticSession("parse", {}, "mock");
    const loop: Record<string, unknown> = { a: 1 };
    loop.self = loop;
    addDiagnosticEvent(session, { step: "loop", status: "info", data: loop });
    expect(() => JSON.stringify(buildPersistedSession(session))).not.toThrow();
  });
});

describe("writeDiagnosticSession", () => {
  it("non scrive niente se il flag è spento", async () => {
    const upload = jest.fn<ReturnType<BlobUploader>, Parameters<BlobUploader>>();
    const res = await writeDiagnosticSession(sampleSession(), {
      env: { ...enabledEnv, DIAGNOSTIC_LOGGING_ENABLED: "false" },
      upload,
      logger: silentLogger,
    });
    expect(res).toBeNull();
    expect(upload).not.toHaveBeenCalled();
  });

  it("non scrive e avvisa se manca la connection string", async () => {
    const upload = jest.fn<ReturnType<BlobUploader>, Parameters<BlobUploader>>();
    const logger = { log: jest.fn(), warn: jest.fn(), error: jest.fn() };
    const res = await writeDiagnosticSession(sampleSession(), {
      env: { DIAGNOSTIC_LOGGING_ENABLED: "true" },
      upload,
      logger,
    });
    expect(res).toBeNull();
    expect(upload).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalled();
  });

  it("scrive il JSON ripulito nel container configurato", async () => {
    const upload = jest
      .fn<ReturnType<BlobUploader>, Parameters<BlobUploader>>()
      .mockResolvedValue(undefined);
    const session = sampleSession();
    const res = await writeDiagnosticSession(session, {
      env: enabledEnv,
      upload,
      logger: silentLogger,
    });
    expect(res).toBe(buildBlobName(session));
    const [conn, container, blobName, content] = upload.mock.calls[0];
    expect(conn).toBe("conn-finta");
    expect(container).toBe("aggr-diagnostics");
    expect(blobName).toBe(res);
    expect(content).not.toContain("chiave-segreta");
    expect(JSON.parse(content).operation).toBe("submit");
  });

  it("usa aggr-diagnostics se il container non è configurato", async () => {
    const upload = jest
      .fn<ReturnType<BlobUploader>, Parameters<BlobUploader>>()
      .mockResolvedValue(undefined);
    await writeDiagnosticSession(sampleSession(), {
      env: {
        DIAGNOSTIC_LOGGING_ENABLED: "true",
        DIAGNOSTIC_STORAGE_CONNECTION_STRING: "conn-finta",
      },
      upload,
      logger: silentLogger,
    });
    expect(upload.mock.calls[0][1]).toBe("aggr-diagnostics");
  });

  it("non lancia se lo storage fallisce", async () => {
    const upload = jest
      .fn<ReturnType<BlobUploader>, Parameters<BlobUploader>>()
      .mockRejectedValue(new Error("storage giù"));
    const logger = { log: jest.fn(), warn: jest.fn(), error: jest.fn() };
    await expect(
      writeDiagnosticSession(sampleSession(), {
        env: enabledEnv,
        upload,
        logger,
      }),
    ).resolves.toBeNull();
    expect(logger.error).toHaveBeenCalled();
  });
});
