jest.mock("server-only", () => ({}));

const findFirst = jest.fn();

jest.mock("@/db", () => ({
  getDb: () => ({ query: { aggregators: { findFirst } } }),
}));
jest.mock("@/config/env", () => ({ serverEnv: {} }));
jest.mock("@/lib/logger/logger.server", () => ({
  __esModule: true,
  default: { info: jest.fn(), error: jest.fn() },
}));
jest.mock("@/lib/logger/logger.server.helpers", () => ({
  logServerError: jest.fn(),
}));

import { readIncrementAggregator } from "../aggregators.service";

const row = {
  id: 7,
  description: "Ente",
  taxCode: "12345678901",
  users: [
    {
      taxCode: "RSSMRA80A01H501U",
      name: "Mario",
      surname: "Rossi",
      email: "mario@example.it",
      role: "MANAGER",
    },
  ],
};

describe("readIncrementAggregator", () => {
  it("returns the aggregator in the function format with a string id", async () => {
    findFirst.mockResolvedValue(row);

    const result = await readIncrementAggregator(7);

    expect(result).toEqual({
      ok: true,
      aggregator: {
        id: "7",
        description: "Ente",
        taxCode: "12345678901",
        users: row.users,
      },
    });
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 7 },
        columns: expect.objectContaining({ hasDoubleProfile: false }),
      }),
    );
  });

  it("reports a missing aggregator", async () => {
    findFirst.mockResolvedValue(undefined);

    await expect(readIncrementAggregator(7)).resolves.toEqual({
      ok: false,
      error: "aggregator_not_found",
    });
  });

  it("reports a database error as internal_error", async () => {
    findFirst.mockRejectedValue(new Error("db down"));

    await expect(readIncrementAggregator(7)).resolves.toEqual({
      ok: false,
      error: "internal_error",
    });
  });
});
