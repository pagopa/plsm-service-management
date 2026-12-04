import type { HttpRequest, InvocationContext } from "@azure/functions";
import { buildPayload } from "../_shared/increment";
import {
  handler as parseHandler,
  MAX_CSV_BYTES,
} from "../increment-parse/handler";
import { handler as submitHandler } from "../increment-submit/handler";
import { aggregator, csv, row } from "./fixtures";

const originalEnv = process.env;

function context() {
  return {
    invocationId: "test",
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  } as unknown as InvocationContext;
}

function formRequest(
  fields: Record<string, string | File | undefined>,
): HttpRequest {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) form.append(key, value);
  }
  return { formData: async () => form } as unknown as HttpRequest;
}

const csvFile = (text: string) =>
  new File([text], "aggregati.csv", { type: "text/csv" });

beforeEach(() => {
  process.env = {
    ...originalEnv,
    SELC_AGGREGATION_INCREMENT_URL: "https://selfcare.example/increment",
    SELC_AGGREGATION_INCREMENT_API_KEY: "chiave-segreta",
    AGGREGATOR_INCREMENT_MODE: "mock",
    DIAGNOSTIC_LOGGING_ENABLED: "false",
  };
  delete process.env.AGGREGATOR_MOCK_OUTCOME;
});

afterAll(() => {
  process.env = originalEnv;
});

describe("POST /increment/parse", () => {
  const valid = () => ({
    aggregator: JSON.stringify(aggregator),
    doubleProfile: "false",
    file: csvFile(csv(row("11111111115"), row("11111111115"))),
  });

  it("restituisce l'anteprima", async () => {
    const res = await parseHandler(formRequest(valid()), context());
    expect(res.status).toBe(200);
    expect(res.jsonBody).toMatchObject({
      stats: {
        totalRows: 2,
        included: 1,
        duplicatesRemoved: 1,
        invalidRows: 0,
      },
    });
  });

  it("blocca con 409 un ente con doppio profilo, senza leggere il CSV", async () => {
    const res = await parseHandler(
      formRequest({ ...valid(), doubleProfile: "true", file: csvFile("") }),
      context(),
    );
    expect(res.status).toBe(409);
    expect(res.jsonBody).toMatchObject({
      error: "DOUBLE_PROFILE_RUNBOOK_REQUIRED",
    });
  });

  it("rifiuta un file oltre 5 MB con 413", async () => {
    const big = csvFile("x".repeat(MAX_CSV_BYTES + 1));
    const res = await parseHandler(
      formRequest({ ...valid(), file: big }),
      context(),
    );
    expect(res.status).toBe(413);
    expect(res.jsonBody).toMatchObject({ error: "FILE_TOO_LARGE" });
  });

  it.each([
    ["senza file", { file: undefined }],
    ["con aggregatore non JSON", { aggregator: "{" }],
    ["con aggregatore incompleto", { aggregator: JSON.stringify({ id: "1" }) }],
    ["con doubleProfile non booleano", { doubleProfile: "forse" }],
    [
      "con origin diverso da IPA e SELC",
      { aggregator: JSON.stringify({ ...aggregator, origin: "MIM" }) },
    ],
  ])("risponde 400 INVALID_REQUEST %s", async (_name, override) => {
    const res = await parseHandler(
      formRequest({ ...valid(), ...override }),
      context(),
    );
    expect(res.status).toBe(400);
    expect(res.jsonBody).toMatchObject({ error: "INVALID_REQUEST" });
  });

  it("risponde 400 INVALID_CSV_STRUCTURE con le colonne mancanti", async () => {
    const res = await parseHandler(
      formRequest({
        ...valid(),
        file: csvFile("Codice Fiscale\n11111111115\n"),
      }),
      context(),
    );
    expect(res.status).toBe(400);
    expect(res.jsonBody).toMatchObject({
      error: "INVALID_CSV_STRUCTURE",
      details: { missingColumns: expect.arrayContaining(["PEC"]) },
    });
  });

  it("risponde 400 NO_VALID_ROWS se nessuna riga è valida", async () => {
    const res = await parseHandler(
      formRequest({ ...valid(), file: csvFile(csv(row("", { pec: "" }))) }),
      context(),
    );
    expect(res.jsonBody).toMatchObject({ error: "NO_VALID_ROWS" });
  });

  it("scrive la sessione diagnostica se il flag è attivo", async () => {
    process.env.DIAGNOSTIC_LOGGING_ENABLED = "true";
    // Senza connection string il logger avvisa e non scrive: basta a vedere che è stato chiamato
    const ctx = context();
    await parseHandler(formRequest(valid()), ctx);
    expect(ctx.warn).toHaveBeenCalledWith(
      expect.stringContaining("DIAGNOSTIC_STORAGE_CONNECTION_STRING"),
    );
  });
});

describe("POST /increment/submit", () => {
  const payload = buildPayload(aggregator, [
    {
      taxCode: "11111111115",
      vatNumber: "11111111115",
      geographicTaxonomies: [],
      address: "Via Uno 1",
      digitalAddress: "ente@pec.example",
      description: "Ente",
      originId: "11111111115",
      origin: "SELC",
      zipCode: "20100",
      city: "Milano",
      county: "MI",
      istatCode: "015146",
      users: [],
    },
  ]);
  const jsonRequest = (body: unknown) =>
    ({ json: async () => body }) as unknown as HttpRequest;
  const fetchOk = (status: number, body = "{}") =>
    jest.fn().mockResolvedValue(new Response(body, { status }));

  it("in mock non chiama Selfcare e risponde MOCKED", async () => {
    const fetchImpl = fetchOk(201);
    const res = await submitHandler(
      jsonRequest({ aggregatorId: "1", payload }),
      context(),
      fetchImpl,
    );
    expect(res.status).toBe(200);
    expect(res.jsonBody).toEqual({ status: "MOCKED", aggregates: 1 });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it.each([
    ["failure", 502, "SELC_INCREMENT_FAILED"],
    ["timeout", 504, "SELC_INCREMENT_TIMEOUT"],
  ])("in mock simula l'esito %s", async (outcome, status, error) => {
    process.env.AGGREGATOR_MOCK_OUTCOME = outcome;
    const res = await submitHandler(
      jsonRequest({ aggregatorId: "1", payload }),
      context(),
    );
    expect(res.status).toBe(status);
    expect(res.jsonBody).toMatchObject({ error });
  });

  it("in live invia con la chiave e risponde SENT su 200/201", async () => {
    process.env.AGGREGATOR_INCREMENT_MODE = "live";
    const fetchImpl = fetchOk(201);
    const res = await submitHandler(
      jsonRequest({ aggregatorId: "1", payload }),
      context(),
      fetchImpl,
    );
    expect(res.jsonBody).toEqual({
      status: "SENT",
      selfcareStatus: 201,
      aggregates: 1,
    });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://selfcare.example/increment");
    expect(init.method).toBe("POST");
    expect(init.headers["Ocp-Apim-Subscription-Key"]).toBe("chiave-segreta");
    expect(JSON.parse(init.body)).toEqual(payload);
  });

  it("in live risponde 502 senza esporre la chiave né il body di Selfcare", async () => {
    process.env.AGGREGATOR_INCREMENT_MODE = "live";
    const res = await submitHandler(
      jsonRequest({ aggregatorId: "1", payload }),
      context(),
      fetchOk(400, '{"detail":"dato interno"}'),
    );
    expect(res.status).toBe(502);
    expect(res.jsonBody).toMatchObject({
      error: "SELC_INCREMENT_FAILED",
      details: { selfcareStatus: 400 },
    });
    const text = JSON.stringify(res.jsonBody);
    expect(text).not.toContain("chiave-segreta");
    expect(text).not.toContain("dato interno");
  });

  it("in live risponde 504 se Selfcare va in timeout, una sola chiamata", async () => {
    process.env.AGGREGATOR_INCREMENT_MODE = "live";
    const timeout = Object.assign(new Error("timeout"), {
      name: "TimeoutError",
    });
    const fetchImpl = jest.fn().mockRejectedValue(timeout);
    const res = await submitHandler(
      jsonRequest({ aggregatorId: "1", payload }),
      context(),
      fetchImpl,
    );
    expect(res.status).toBe(504);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("rifiuta un payload con valori fissi diversi dallo script", async () => {
    const res = await submitHandler(
      jsonRequest({
        aggregatorId: "1",
        payload: { ...payload, productId: "prod-io" },
      }),
      context(),
    );
    expect(res.status).toBe(400);
    expect(res.jsonBody).toMatchObject({ error: "INVALID_REQUEST" });
  });

  it("rifiuta un payload con un Codice Fiscale non valido", async () => {
    const [first] = payload.aggregates;
    const res = await submitHandler(
      jsonRequest({
        aggregatorId: "1",
        payload: {
          ...payload,
          aggregates: [{ ...first, taxCode: "1111111115" }],
        },
      }),
      context(),
    );
    expect(res.status).toBe(400);
    expect(res.jsonBody).toMatchObject({
      error: "INVALID_REQUEST",
      details: {
        issues: [
          {
            path: ["payload", "aggregates", 0, "taxCode"],
            message: "Codice Fiscale non valido",
          },
        ],
      },
    });
  });

  it("risponde 500 se manca la configurazione, senza chiamare Selfcare", async () => {
    process.env.AGGREGATOR_INCREMENT_MODE = "live";
    delete process.env.SELC_AGGREGATION_INCREMENT_API_KEY;
    const fetchImpl = fetchOk(201);
    const res = await submitHandler(
      jsonRequest({ aggregatorId: "1", payload }),
      context(),
      fetchImpl,
    );
    expect(res.status).toBe(500);
    expect(res.jsonBody).toMatchObject({ error: "CONFIGURATION_ERROR" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
