jest.mock("server-only", () => ({}));

const returning = jest.fn();
const onConflictDoUpdate = jest.fn(() => ({ returning }));
const values = jest.fn(() => ({ onConflictDoUpdate }));
const insert = jest.fn(() => ({ values }));
const limit = jest.fn();
const where = jest.fn(() => ({ limit }));
const from = jest.fn(() => ({ where }));
const select = jest.fn(() => ({ from }));
const updateWhere = jest.fn();
const set = jest.fn(() => ({ where: updateWhere }));
const update = jest.fn(() => ({ set }));

jest.mock("@/db", () => ({
  getDb: () => ({ insert, select, update }),
}));
jest.mock("@/lib/logger/logger.server.helpers", () => ({
  logServerError: jest.fn(),
}));

import { logServerError } from "@/lib/logger/logger.server.helpers";

import {
  acquireSubmission,
  completeSubmission,
  outcomeStatus,
} from "../increment-submissions.service";

const HASH = "a".repeat(64);

describe("acquireSubmission", () => {
  it("acquires a new or retryable submission atomically", async () => {
    returning.mockResolvedValue([{ id: 42 }]);

    await expect(acquireSubmission(7, HASH)).resolves.toEqual({
      ok: true,
      id: 42,
    });
    expect(values).toHaveBeenCalledWith({
      aggregatorId: 7,
      payloadHash: HASH,
      status: "IN_PROGRESS",
    });
    expect(onConflictDoUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        set: expect.objectContaining({ status: "IN_PROGRESS" }),
        setWhere: expect.anything(),
      }),
    );
    expect(select).not.toHaveBeenCalled();
  });

  it.each(["IN_PROGRESS", "SENT", "UNKNOWN"])(
    "reports a blocking %s submission",
    async (status) => {
      returning.mockResolvedValue([]);
      limit.mockResolvedValue([{ status }]);

      await expect(acquireSubmission(7, HASH)).resolves.toEqual({
        ok: false,
        error: "blocked",
        status,
      });
    },
  );

  it("stays blocked if the row changed between the two queries", async () => {
    returning.mockResolvedValue([]);
    limit.mockResolvedValue([{ status: "FAILED" }]);

    await expect(acquireSubmission(7, HASH)).resolves.toEqual({
      ok: false,
      error: "blocked",
      status: "IN_PROGRESS",
    });
  });

  it("reports a database error", async () => {
    returning.mockRejectedValue(new Error("db down"));

    await expect(acquireSubmission(7, HASH)).resolves.toEqual({
      ok: false,
      error: "internal_error",
    });
  });
});

describe("outcomeStatus", () => {
  it.each([
    [{ status: 200, body: { status: "SENT", aggregates: 3 } }, "SENT"],
    [{ status: 200, body: { status: "MOCKED", aggregates: 3 } }, "MOCKED"],
    [{ status: 400, body: { error: "INVALID_REQUEST" } }, "FAILED"],
    [
      { status: 409, body: { error: "DOUBLE_PROFILE_RUNBOOK_REQUIRED" } },
      "FAILED",
    ],
    [{ status: 500, body: { error: "CONFIGURATION_ERROR" } }, "FAILED"],
    [{ status: 502, body: { error: "AGGREGATOR_FN_REJECTED" } }, "FAILED"],
    [
      {
        status: 502,
        body: {
          error: "SELC_INCREMENT_FAILED",
          details: { selfcareStatus: 400 },
        },
      },
      "FAILED",
    ],
    [
      {
        status: 502,
        body: {
          error: "SELC_INCREMENT_FAILED",
          details: { selfcareStatus: 503 },
        },
      },
      "UNKNOWN",
    ],
    [{ status: 504, body: { error: "SELC_INCREMENT_TIMEOUT" } }, "UNKNOWN"],
    [
      { status: 504, body: { error: "AGGREGATOR_FN_OUTCOME_UNKNOWN" } },
      "UNKNOWN",
    ],
    [{ status: 500, body: { error: "SOMETHING_ELSE" } }, "UNKNOWN"],
  ])("maps %j to %s", (result, expected) => {
    expect(outcomeStatus(result).status).toBe(expected);
  });

  it("keeps the number of aggregates of a successful submit", () => {
    expect(
      outcomeStatus({ status: 200, body: { status: "SENT", aggregates: 3 } }),
    ).toEqual({ status: "SENT", aggregatesCount: 3 });
  });
});

describe("completeSubmission", () => {
  it("records the outcome and the function error code", async () => {
    updateWhere.mockResolvedValue(undefined);

    await completeSubmission(42, {
      status: 504,
      body: { error: "SELC_INCREMENT_TIMEOUT" },
    });

    expect(set).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "UNKNOWN",
        fnStatus: 504,
        fnError: "SELC_INCREMENT_TIMEOUT",
        aggregatesCount: null,
      }),
    );
  });

  it("logs a database error without throwing", async () => {
    updateWhere.mockRejectedValue(new Error("db down"));

    await expect(
      completeSubmission(42, {
        status: 200,
        body: { status: "SENT", aggregates: 1 },
      }),
    ).resolves.toBeUndefined();
    expect(logServerError).toHaveBeenCalled();
  });
});
