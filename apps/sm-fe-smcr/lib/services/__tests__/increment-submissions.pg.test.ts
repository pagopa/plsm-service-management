/**
 * Test di integrazione della deduplica su PostgreSQL reale (SMION-932).
 * Gira solo con INTEGRATION_DATABASE_URL, su un DB usa e getta:
 *
 *   docker run -d --rm --name plsm-pg-it -e POSTGRES_PASSWORD=it -p 55432:5432 postgres:16
 *   INTEGRATION_DATABASE_URL=postgres://postgres:it@localhost:55432/postgres \
 *     yarn test increment-submissions.pg
 *
 * Crea uno schema temporaneo, applica le migrazioni degli aggregatori e lo
 * elimina alla fine.
 */
jest.mock("server-only", () => ({}));
jest.mock("@/lib/logger/logger.server.helpers", () => ({
  logServerError: jest.fn(),
}));

let mockDb: unknown;
jest.mock("@/db", () => ({ getDb: () => mockDb }));

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import {
  acquireSubmission,
  completeSubmission,
} from "../increment-submissions.service";

// Solo per l'esecuzione locale/manuale: non è un input della pipeline turbo.
// eslint-disable-next-line turbo/no-undeclared-env-vars
const url = process.env.INTEGRATION_DATABASE_URL;
const describeIfDb = url ? describe : describe.skip;

const MIGRATIONS = ["add-aggregators", "add-aggregator-increment-submissions"];
const PARALLEL = 10;

function migrationSql(name: string): string[] {
  const dir = join(__dirname, "../../../db/migrations");
  const folder = readdirSync(dir).find((entry) => entry.endsWith(`_${name}`));
  if (!folder) throw new Error(`Migrazione ${name} non trovata`);
  return readFileSync(join(dir, folder, "migration.sql"), "utf8")
    .split("--> statement-breakpoint")
    .map((statement) => statement.trim())
    .filter(Boolean);
}

describeIfDb("acquireSubmission su PostgreSQL", () => {
  const schema = `it_smion932_${Date.now()}`;
  let admin: Pool;
  let pool: Pool;
  let aggregatorId: number;
  let hashCounter = 0;

  const newHash = () => (++hashCounter).toString(16).padStart(64, "0");

  const rows = async (hash: string) =>
    (
      await pool.query(
        "SELECT status FROM aggregator_increment_submissions WHERE payload_hash = $1",
        [hash],
      )
    ).rows;

  const acquireInParallel = (hash: string) =>
    Promise.all(
      Array.from({ length: PARALLEL }, () =>
        acquireSubmission(aggregatorId, hash),
      ),
    );

  beforeAll(async () => {
    admin = new Pool({ connectionString: url, max: 1 });
    await admin.query(`CREATE SCHEMA "${schema}"`);

    pool = new Pool({
      connectionString: url,
      max: PARALLEL,
      options: `-c search_path="${schema}"`,
    });
    for (const name of MIGRATIONS) {
      for (const statement of migrationSql(name)) await pool.query(statement);
    }
    mockDb = drizzle({ client: pool });

    const { rows: inserted } = await pool.query(
      `INSERT INTO aggregators (description, tax_code, institution_type, origin,
         origin_id, address, city, zip_code, county, digital_address,
         istat_code, recipient_code, vat_number)
       VALUES ('Ente IT', '12345678901', 'PA', 'IPA', 'ipa', 'Via Roma 1',
         'Roma', '00100', 'RM', 'pec@example.it', '058091', 'ABC123',
         '12345678901')
       RETURNING id`,
    );
    aggregatorId = inserted[0].id;
  });

  afterAll(async () => {
    await pool?.end();
    await admin?.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await admin?.end();
  });

  it(`lets exactly one of ${PARALLEL} parallel reservations win`, async () => {
    const hash = newHash();

    const results = await acquireInParallel(hash);

    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.filter((result) => !result.ok)).toEqual(
      Array(PARALLEL - 1).fill({
        ok: false,
        error: "blocked",
        status: "IN_PROGRESS",
      }),
    );
    expect(await rows(hash)).toEqual([{ status: "IN_PROGRESS" }]);
  });

  it.each([
    ["FAILED", { status: 400, body: { error: "INVALID_REQUEST" } }],
    ["MOCKED", { status: 200, body: { status: "MOCKED", aggregates: 1 } }],
  ])(
    "allows exactly one new reservation after %s",
    async (expected, result) => {
      const hash = newHash();
      const first = await acquireSubmission(aggregatorId, hash);
      if (!first.ok) throw new Error("prima prenotazione non riuscita");
      await completeSubmission(first.id, result);
      expect(await rows(hash)).toEqual([{ status: expected }]);

      const results = await acquireInParallel(hash);

      expect(results.filter((r) => r.ok)).toEqual([{ ok: true, id: first.id }]);
      expect(await rows(hash)).toEqual([{ status: "IN_PROGRESS" }]);
    },
  );

  it.each([
    ["SENT", { status: 200, body: { status: "SENT", aggregates: 1 } }],
    ["UNKNOWN", { status: 504, body: { error: "SELC_INCREMENT_TIMEOUT" } }],
  ])("blocks every new reservation after %s", async (expected, result) => {
    const hash = newHash();
    const first = await acquireSubmission(aggregatorId, hash);
    if (!first.ok) throw new Error("prima prenotazione non riuscita");
    await completeSubmission(first.id, result);

    const results = await acquireInParallel(hash);

    expect(results).toEqual(
      Array(PARALLEL).fill({ ok: false, error: "blocked", status: expected }),
    );
    expect(await rows(hash)).toEqual([{ status: expected }]);
  });

  it("refuses to delete an aggregator with recorded submissions", async () => {
    await expect(
      pool.query("DELETE FROM aggregators WHERE id = $1", [aggregatorId]),
    ).rejects.toThrow(/foreign key/);
  });
});
