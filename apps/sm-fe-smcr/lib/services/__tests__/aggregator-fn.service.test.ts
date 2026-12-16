jest.mock("server-only", () => ({}));

const env: { AGGREGATOR_FN_URL?: string; AGGREGATOR_FN_KEY?: string } = {};

jest.mock("@/config/env", () => ({ serverEnv: env }));
jest.mock("@/lib/logger/logger.server", () => ({
  __esModule: true,
  default: { info: jest.fn(), error: jest.fn() },
}));
jest.mock("@/lib/logger/logger.server.helpers", () => ({
  logServerError: jest.fn(),
}));
jest.mock("@/db", () => ({ getDb: jest.fn() }));

import logger from "@/lib/logger/logger.server";
import { logServerError } from "@/lib/logger/logger.server.helpers";

import { callAggregatorFn } from "../aggregator-fn.service";
import { outcomeStatus } from "../increment-submissions.service";

const fetchMock = jest.fn();

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

describe("callAggregatorFn", () => {
  beforeEach(() => {
    env.AGGREGATOR_FN_URL = "https://aggregator.example/";
    env.AGGREGATOR_FN_KEY = "fn-key";
    global.fetch = fetchMock;
  });

  it("returns CONFIGURATION_ERROR without calling the function when env is missing", async () => {
    env.AGGREGATOR_FN_KEY = undefined;

    const result = await callAggregatorFn("submit", "{}");

    expect(result).toEqual({
      status: 500,
      body: expect.objectContaining({ error: "CONFIGURATION_ERROR" }),
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("posts JSON to /submit with the function key and returns the response as is", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ status: "MOCKED", aggregates: 3 }),
    );

    const result = await callAggregatorFn("submit", '{"aggregatorId":"1"}');

    expect(result).toEqual({
      status: 200,
      body: { status: "MOCKED", aggregates: 3 },
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://aggregator.example/api/v1/increment/submit");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({
      "x-functions-key": "fn-key",
      "Content-Type": "application/json",
    });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("posts multipart to /parse without forcing the content type", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ payload: {} }));
    const form = new FormData();

    await callAggregatorFn("parse", form);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://aggregator.example/api/v1/increment/parse");
    expect(init.body).toBe(form);
    expect(init.headers).toEqual({ "x-functions-key": "fn-key" });
  });

  it("keeps the function error codes", async () => {
    const error = {
      error: "DOUBLE_PROFILE_RUNBOOK_REQUIRED",
      message: "Doppio profilo",
    };
    fetchMock.mockResolvedValue(jsonResponse(error, 409));

    await expect(callAggregatorFn("parse", new FormData())).resolves.toEqual({
      status: 409,
      body: error,
    });
  });

  it("does not retry a submit and reports the outcome as unknown on timeout", async () => {
    const timeout = new Error("timeout");
    timeout.name = "TimeoutError";
    fetchMock.mockRejectedValue(timeout);

    const result = await callAggregatorFn("submit", "{}");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      status: 504,
      body: expect.objectContaining({ error: "AGGREGATOR_FN_OUTCOME_UNKNOWN" }),
    });
  });

  it("reports the submit outcome as unknown when the connection drops", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));

    const result = await callAggregatorFn("submit", "{}");

    expect(result).toEqual({
      status: 502,
      body: expect.objectContaining({ error: "AGGREGATOR_FN_OUTCOME_UNKNOWN" }),
    });
  });

  it("treats a timeout while reading the submit body as an unknown outcome", async () => {
    const timeout = new Error("timeout");
    timeout.name = "TimeoutError";
    fetchMock.mockResolvedValue({
      status: 200,
      text: jest.fn().mockRejectedValue(timeout),
    });

    const result = await callAggregatorFn("submit", "{}");

    expect(result).toEqual({
      status: 504,
      body: expect.objectContaining({ error: "AGGREGATOR_FN_OUTCOME_UNKNOWN" }),
    });
  });

  it("reports a parse timeout explicitly", async () => {
    const timeout = new Error("timeout");
    timeout.name = "TimeoutError";
    fetchMock.mockRejectedValue(timeout);

    const result = await callAggregatorFn("parse", new FormData());

    expect(result).toEqual({
      status: 504,
      body: expect.objectContaining({ error: "AGGREGATOR_FN_TIMEOUT" }),
    });
  });

  it("reports an unreachable function as 502 on parse", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));

    const result = await callAggregatorFn("parse", new FormData());

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      status: 502,
      body: expect.objectContaining({ error: "AGGREGATOR_FN_UNAVAILABLE" }),
    });
  });

  it("reports a non JSON response as 502", async () => {
    fetchMock.mockResolvedValue(new Response("<html>", { status: 500 }));

    const result = await callAggregatorFn("parse", new FormData());

    expect(result).toEqual({
      status: 502,
      body: expect.objectContaining({
        error: "AGGREGATOR_FN_INVALID_RESPONSE",
      }),
    });
  });

  it("reports an unreadable submit 5xx as an unknown outcome", async () => {
    fetchMock.mockResolvedValue(new Response("<html>", { status: 500 }));

    const result = await callAggregatorFn("submit", "{}");

    expect(result).toEqual({
      status: 502,
      body: expect.objectContaining({ error: "AGGREGATOR_FN_OUTCOME_UNKNOWN" }),
    });
  });

  it.each([{}, null, { status: "DONE", aggregates: 1 }])(
    "reports a submit 200 outside the contract (%j) as an unknown outcome",
    async (body) => {
      fetchMock.mockResolvedValue(jsonResponse(body));

      const result = await callAggregatorFn("submit", "{}");

      expect(result).toEqual({
        status: 502,
        body: expect.objectContaining({
          error: "AGGREGATOR_FN_OUTCOME_UNKNOWN",
        }),
      });
    },
  );

  it.each([{}, null, { payload: {} }])(
    "reports a parse 200 outside the contract (%j) as an invalid response",
    async (body) => {
      fetchMock.mockResolvedValue(jsonResponse(body));

      const result = await callAggregatorFn("parse", new FormData());

      expect(result).toEqual({
        status: 502,
        body: expect.objectContaining({
          error: "AGGREGATOR_FN_INVALID_RESPONSE",
        }),
      });
    },
  );

  it("returns a valid parse preview as is", async () => {
    const preview = {
      payload: { productId: "prod-pagopa" },
      stats: {
        totalRows: 2,
        included: 1,
        duplicatesRemoved: 1,
        invalidRows: 0,
      },
      invalidRows: [],
    };
    fetchMock.mockResolvedValue(jsonResponse(preview));

    await expect(callAggregatorFn("parse", new FormData())).resolves.toEqual({
      status: 200,
      body: preview,
    });
  });

  // Client + outcomeStatus insieme: rifiuto certo → FAILED, esito perso → UNKNOWN.
  it.each([
    [
      "400 with the function error",
      jsonResponse({ error: "INVALID_REQUEST", message: "x" }, 400),
      "FAILED",
    ],
    ["401 without body", new Response(null, { status: 401 }), "FAILED"],
    ["403 HTML", new Response("<html>403</html>", { status: 403 }), "FAILED"],
    [
      "404 JSON outside the contract",
      jsonResponse({ code: 404 }, 404),
      "FAILED",
    ],
    ["500 without body", new Response(null, { status: 500 }), "UNKNOWN"],
    ["200 outside the contract", jsonResponse({}), "UNKNOWN"],
  ])(
    "records a submit answered with %s as %s",
    async (_, response, expected) => {
      fetchMock.mockResolvedValue(response);

      const result = await callAggregatorFn("submit", "{}");

      expect(outcomeStatus(result).status).toBe(expected);
    },
  );

  it("does not forward an infrastructure 401 shaped like a function error", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        { error: "Unauthorized", message: "Invalid function key" },
        401,
      ),
    );

    const result = await callAggregatorFn("submit", "{}");

    expect(result).toEqual({
      status: 502,
      body: expect.objectContaining({
        error: "AGGREGATOR_FN_REJECTED",
        details: { fnStatus: 401 },
      }),
    });
    expect(outcomeStatus(result).status).toBe("FAILED");
  });

  it("does not forward a function 401 to the browser", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }));

    await expect(callAggregatorFn("parse", new FormData())).resolves.toEqual({
      status: 502,
      body: expect.objectContaining({
        error: "AGGREGATOR_FN_REJECTED",
        details: { fnStatus: 401 },
      }),
    });
  });

  it("records a submit timeout as UNKNOWN", async () => {
    const timeout = new Error("timeout");
    timeout.name = "TimeoutError";
    fetchMock.mockRejectedValue(timeout);

    const result = await callAggregatorFn("submit", "{}");

    expect(outcomeStatus(result).status).toBe("UNKNOWN");
  });

  it("never logs the request body", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ status: "MOCKED" }));
    const body = '{"payload":{"taxCode":"RSSMRA80A01H501U"}}';

    await callAggregatorFn("submit", body);

    const logged = JSON.stringify([
      jest.mocked(logger.info).mock.calls,
      jest.mocked(logServerError).mock.calls,
    ]);
    expect(logged).not.toContain("RSSMRA80A01H501U");
  });
});
