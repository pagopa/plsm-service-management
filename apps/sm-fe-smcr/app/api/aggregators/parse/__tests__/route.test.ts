const getServerSession = jest.fn();
const hasCurrentPermission = jest.fn();
const readIncrementAggregator = jest.fn();
const checkSelfcareUniqueness = jest.fn();
const createIncrementToken = jest.fn(() => "signed-token");
const callAggregatorFn = jest.fn();

jest.mock("@/lib/auth/server", () => ({ getServerSession }));
jest.mock("@/lib/auth/dashboard-access", () => ({ hasCurrentPermission }));
jest.mock("@/lib/services/aggregators.service", () => ({
  readIncrementAggregator,
  checkSelfcareUniqueness,
}));
jest.mock("@/lib/aggregators/increment-token", () => ({
  createIncrementToken,
}));
jest.mock("@/lib/services/aggregator-fn.service", () => ({
  callAggregatorFn,
}));

import { POST } from "../route";

const aggregator = {
  id: "7",
  description: "Ente",
  taxCode: "12345678901",
  users: [],
};

const parseRequest = (fields: { aggregatorId?: string; file?: File }) => {
  const form = new FormData();
  if (fields.aggregatorId !== undefined) {
    form.append("aggregatorId", fields.aggregatorId);
  }
  if (fields.file) form.append("file", fields.file);
  return new Request("http://localhost/api/aggregators/parse", {
    method: "POST",
    body: form,
  });
};

const csv = () =>
  new File(["Codice Fiscale\nRSSMRA80A01H501U\n"], "enti.csv", {
    type: "text/csv",
  });

describe("POST /api/aggregators/parse", () => {
  beforeEach(() => {
    getServerSession.mockResolvedValue({ user: {} });
    hasCurrentPermission.mockResolvedValue(true);
    readIncrementAggregator.mockResolvedValue({
      ok: true,
      aggregator,
      hasDoubleProfile: false,
    });
    checkSelfcareUniqueness.mockResolvedValue({
      ok: true,
      status: "unique",
      institutionsCount: 1,
    });
    callAggregatorFn.mockResolvedValue({
      status: 200,
      body: { payload: {}, stats: {}, invalidRows: [] },
    });
  });

  it("rejects unauthenticated users", async () => {
    getServerSession.mockResolvedValue(null);

    const response = await POST(
      parseRequest({ aggregatorId: "7", file: csv() }),
    );

    expect(response.status).toBe(401);
    expect(callAggregatorFn).not.toHaveBeenCalled();
  });

  it("rejects users without onboarding.read", async () => {
    hasCurrentPermission.mockResolvedValue(false);

    const response = await POST(
      parseRequest({ aggregatorId: "7", file: csv() }),
    );

    expect(response.status).toBe(403);
    expect(callAggregatorFn).not.toHaveBeenCalled();
  });

  it("rejects an invalid aggregator id", async () => {
    const response = await POST(
      parseRequest({ aggregatorId: "abc", file: csv() }),
    );

    expect(response.status).toBe(400);
    expect(readIncrementAggregator).not.toHaveBeenCalled();
  });

  it("rejects a missing file", async () => {
    const response = await POST(parseRequest({ aggregatorId: "7" }));

    expect(response.status).toBe(400);
  });

  it("returns 404 when the aggregator does not exist", async () => {
    readIncrementAggregator.mockResolvedValue({
      ok: false,
      error: "aggregator_not_found",
    });

    const response = await POST(
      parseRequest({ aggregatorId: "7", file: csv() }),
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({
      error: "AGGREGATOR_NOT_FOUND",
    });
    expect(callAggregatorFn).not.toHaveBeenCalled();
  });

  it("blocks aggregators missing on Selfcare", async () => {
    checkSelfcareUniqueness.mockResolvedValue({
      ok: true,
      status: "not_on_selfcare",
      institutionsCount: 0,
    });

    const response = await POST(
      parseRequest({ aggregatorId: "7", file: csv() }),
    );

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      error: "AGGREGATOR_NOT_ON_SELFCARE",
    });
    expect(callAggregatorFn).not.toHaveBeenCalled();
  });

  it("returns 502 when the Selfcare check fails", async () => {
    checkSelfcareUniqueness.mockResolvedValue({
      ok: false,
      error: "selfcare_error",
    });

    const response = await POST(
      parseRequest({ aggregatorId: "7", file: csv() }),
    );

    expect(response.status).toBe(502);
    expect(callAggregatorFn).not.toHaveBeenCalled();
  });

  it("forwards aggregator from DB, doubleProfile and file to the function", async () => {
    const response = await POST(
      parseRequest({ aggregatorId: "7", file: csv() }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      payload: {},
      stats: {},
      invalidRows: [],
      confirmationToken: "signed-token",
    });
    expect(readIncrementAggregator).toHaveBeenCalledWith(7);
    expect(checkSelfcareUniqueness).toHaveBeenCalledWith(7, "12345678901");
    expect(createIncrementToken).toHaveBeenCalledWith("7", {});

    const [operation, form] = callAggregatorFn.mock.calls[0];
    expect(operation).toBe("parse");
    expect(JSON.parse(form.get("aggregator"))).toEqual(aggregator);
    expect(form.get("doubleProfile")).toBe("false");
    expect(await (form.get("file") as File).text()).toContain("Codice Fiscale");
  });

  it.each([
    ["Selfcare finds a double profile", "double_profile", false],
    ["the DB flag forces it", "unique", true],
  ])(
    "sends doubleProfile=true when %s",
    async (_, status, hasDoubleProfile) => {
      checkSelfcareUniqueness.mockResolvedValue({
        ok: true,
        status,
        institutionsCount: 2,
      });
      readIncrementAggregator.mockResolvedValue({
        ok: true,
        aggregator,
        hasDoubleProfile,
      });

      await POST(parseRequest({ aggregatorId: "7", file: csv() }));

      expect(callAggregatorFn.mock.calls[0][1].get("doubleProfile")).toBe(
        "true",
      );
    },
  );

  it("returns 500 when the uniqueness check fails on the database", async () => {
    checkSelfcareUniqueness.mockResolvedValue({
      ok: false,
      error: "internal_error",
    });

    const response = await POST(
      parseRequest({ aggregatorId: "7", file: csv() }),
    );

    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({ error: "INTERNAL_ERROR" });
  });

  it("passes function errors through unchanged", async () => {
    const error = {
      error: "INVALID_CSV_STRUCTURE",
      message: "Colonne mancanti",
      details: { missingColumns: ["PEC"] },
    };
    callAggregatorFn.mockResolvedValue({ status: 400, body: error });

    const response = await POST(
      parseRequest({ aggregatorId: "7", file: csv() }),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual(error);
    expect(createIncrementToken).not.toHaveBeenCalled();
  });
});
