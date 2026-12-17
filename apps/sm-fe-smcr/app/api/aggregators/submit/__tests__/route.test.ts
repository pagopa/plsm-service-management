jest.mock("server-only", () => ({}));

const getServerSession = jest.fn();
const hasCurrentPermission = jest.fn();
const callAggregatorFn = jest.fn();
const acquireSubmission = jest.fn();
const completeSubmission = jest.fn();

jest.mock("@/lib/auth/server", () => ({ getServerSession }));
jest.mock("@/lib/auth/dashboard-access", () => ({ hasCurrentPermission }));
jest.mock("@/lib/services/aggregator-fn.service", () => ({
  callAggregatorFn,
}));
jest.mock("@/lib/services/increment-submissions.service", () => ({
  acquireSubmission,
  completeSubmission,
}));

import {
  createIncrementToken,
  hashPayload,
  INCREMENT_TOKEN_TTL_MS,
} from "@/lib/aggregators/increment-token";

import { POST } from "../route";

const payload = {
  productId: "prod-pagopa",
  institution: { taxCode: "12345678901" },
  aggregates: [{ taxCode: "RSSMRA80A01H501U" }],
};

const confirmed = () => ({
  aggregatorId: "7",
  payload,
  confirmationToken: createIncrementToken("7", payload),
});

const submitRequest = (value: unknown, contentType = "application/json") =>
  new Request("http://localhost/api/aggregators/submit", {
    method: "POST",
    headers: { "Content-Type": contentType },
    body: typeof value === "string" ? value : JSON.stringify(value),
  });

describe("POST /api/aggregators/submit", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      AUTH_JWT_SECRET: "x".repeat(32),
      AUTH_JWT_AUDIENCE: "aud",
      AUTH_JWT_ISSUER: "iss",
    };
    getServerSession.mockResolvedValue({ user: {} });
    hasCurrentPermission.mockResolvedValue(true);
    callAggregatorFn.mockResolvedValue({
      status: 200,
      body: { status: "MOCKED", aggregates: 1 },
    });
    acquireSubmission.mockResolvedValue({ ok: true, id: 42 });
    completeSubmission.mockResolvedValue(undefined);
  });

  afterEach(() => {
    process.env = originalEnv;
    jest.useRealTimers();
  });

  it("rejects users without onboarding.read", async () => {
    hasCurrentPermission.mockResolvedValue(false);

    const response = await POST(submitRequest(confirmed()));

    expect(response.status).toBe(403);
    expect(callAggregatorFn).not.toHaveBeenCalled();
  });

  it("rejects a non JSON body", async () => {
    const response = await POST(submitRequest("a=b", "text/plain"));

    expect(response.status).toBe(400);
    expect(callAggregatorFn).not.toHaveBeenCalled();
  });

  it("rejects a request without confirmation token", async () => {
    const response = await POST(submitRequest({ aggregatorId: "7", payload }));

    expect(response.status).toBe(400);
    expect(callAggregatorFn).not.toHaveBeenCalled();
  });

  it("rejects a payload altered after the parse", async () => {
    const body = confirmed();
    body.payload = {
      ...payload,
      aggregates: [{ taxCode: "VRDLGU80A01H501Z" }],
    };

    const response = await POST(submitRequest(body));

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      error: "CONFIRMATION_INVALID",
    });
    expect(callAggregatorFn).not.toHaveBeenCalled();
  });

  it("rejects a token issued for another aggregator", async () => {
    const response = await POST(
      submitRequest({ ...confirmed(), aggregatorId: "8" }),
    );

    expect(response.status).toBe(409);
    expect(callAggregatorFn).not.toHaveBeenCalled();
  });

  it("rejects a forged token", async () => {
    const [data] = confirmed().confirmationToken.split(".");

    const response = await POST(
      submitRequest({ ...confirmed(), confirmationToken: `${data}.forged` }),
    );

    expect(response.status).toBe(409);
    expect(callAggregatorFn).not.toHaveBeenCalled();
  });

  it("rejects an expired token", async () => {
    const body = confirmed();
    jest.useFakeTimers({ now: Date.now() + INCREMENT_TOKEN_TTL_MS + 1 });

    const response = await POST(submitRequest(body));

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      error: "CONFIRMATION_EXPIRED",
    });
    expect(callAggregatorFn).not.toHaveBeenCalled();
  });

  it("forwards the confirmed payload once, without the token", async () => {
    const response = await POST(submitRequest(confirmed()));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "MOCKED", aggregates: 1 });
    expect(callAggregatorFn).toHaveBeenCalledTimes(1);
    expect(callAggregatorFn).toHaveBeenCalledWith(
      "submit",
      JSON.stringify({ aggregatorId: "7", payload }),
    );
    expect(acquireSubmission).toHaveBeenCalledWith(7, hashPayload(payload));
    expect(completeSubmission).toHaveBeenCalledWith(42, {
      status: 200,
      body: { status: "MOCKED", aggregates: 1 },
    });
  });

  it.each([
    ["IN_PROGRESS", "SUBMISSION_IN_PROGRESS"],
    ["SENT", "ALREADY_SUBMITTED"],
    ["UNKNOWN", "SUBMISSION_OUTCOME_UNKNOWN"],
  ])(
    "blocks a payload already %s without calling the function",
    async (status, error) => {
      acquireSubmission.mockResolvedValue({
        ok: false,
        error: "blocked",
        status,
      });

      const response = await POST(submitRequest(confirmed()));

      expect(response.status).toBe(409);
      expect(await response.json()).toMatchObject({ error });
      expect(callAggregatorFn).not.toHaveBeenCalled();
      expect(completeSubmission).not.toHaveBeenCalled();
    },
  );

  it("does not call the function when the submission cannot be recorded", async () => {
    acquireSubmission.mockResolvedValue({ ok: false, error: "internal_error" });

    const response = await POST(submitRequest(confirmed()));

    expect(response.status).toBe(500);
    expect(callAggregatorFn).not.toHaveBeenCalled();
  });

  it("does not record a submission for an invalid token", async () => {
    await POST(submitRequest({ ...confirmed(), aggregatorId: "8" }));

    expect(acquireSubmission).not.toHaveBeenCalled();
  });

  it("passes function errors through unchanged", async () => {
    const error = {
      error: "SELC_INCREMENT_FAILED",
      message: "Selfcare ha risposto 500",
      details: { selfcareStatus: 500 },
    };
    callAggregatorFn.mockResolvedValue({ status: 502, body: error });

    const response = await POST(submitRequest(confirmed()));

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual(error);
    expect(callAggregatorFn).toHaveBeenCalledTimes(1);
  });
});
