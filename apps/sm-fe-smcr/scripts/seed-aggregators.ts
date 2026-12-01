/**
 * Caricamento una tantum degli enti aggregatori (SMION-920).
 *
 * I dati veri (CF ed email degli utenti) NON vanno in git: il file JSON sta fuori
 * dal repo e si passa come argomento. In dev si usa scripts/aggregators.example.json
 * (dati finti).
 *
 * Formato: lista di aggregatori, oppure AGGREGATORS_DATABASE di config_increment.py
 * esportato così (da lanciare dove sta il config, il JSON resta fuori dal repo):
 *   python3 -c "import json,config_increment as c; print(json.dumps(c.AGGREGATORS_DATABASE, ensure_ascii=False))" > ~/aggregators.json
 *
 * Uso:
 *   DATABASE_URL=... yarn db:seed:aggregators <file.json> [--dry-run]
 *
 * Idempotente: aggiorna gli aggregatori per id (o per codice fiscale se l'id manca)
 * e sostituisce i loro utenti. Gli aggregatori non presenti nel file restano intatti.
 */
import "dotenv/config";
import { readFile } from "node:fs/promises";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq, sql } from "drizzle-orm";
import { Pool } from "pg";
import { aggregators, aggregatorUsers } from "../db/schema";
import {
  aggregatorListInputSchema,
  normalizeAggregatorsJson,
} from "../lib/aggregators/schema";

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const file = args.find((arg) => !arg.startsWith("--"));

  if (!file) {
    throw new Error(
      "Indica il file JSON: yarn db:seed:aggregators <file.json> [--dry-run]",
    );
  }

  const parsed = aggregatorListInputSchema.safeParse(
    normalizeAggregatorsJson(JSON.parse(await readFile(file, "utf8"))),
  );
  if (!parsed.success) {
    // Solo percorsi e messaggi: mai i valori, che contengono dati personali
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`File non valido:\n${issues}`);
  }
  const list = parsed.data;
  const users = list.reduce((sum, a) => sum + a.users.length, 0);

  // eslint-disable-next-line turbo/no-undeclared-env-vars -- Il seed è eseguito direttamente da Yarn, fuori da Turbo.
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL non è impostata.");
  }
  const host = new URL(connectionString).hostname;

  process.stdout.write(
    `${dryRun ? "[dry-run] " : ""}${list.length} aggregatori, ${users} utenti → ${host}\n`,
  );
  if (dryRun) {
    return;
  }

  const pool = new Pool({
    connectionString,
    max: 1,
    connectionTimeoutMillis: 10_000,
  });
  try {
    const db = drizzle({ client: pool });
    await db.transaction(async (tx) => {
      for (const { users: aggregatorUserList, id, ...fields } of list) {
        const values = { ...fields, updatedAt: sql`now()` };
        const [row] = id
          ? await tx
              .insert(aggregators)
              .values({ id, ...values })
              .onConflictDoUpdate({ target: aggregators.id, set: values })
              .returning({ id: aggregators.id })
          : await tx
              .insert(aggregators)
              .values(values)
              .onConflictDoUpdate({ target: aggregators.taxCode, set: values })
              .returning({ id: aggregators.id });

        if (!row) {
          throw new Error("Upsert dell'aggregatore senza id restituito");
        }

        await tx
          .delete(aggregatorUsers)
          .where(eq(aggregatorUsers.aggregatorId, row.id));
        await tx.insert(aggregatorUsers).values(
          aggregatorUserList.map((user) => ({
            ...user,
            aggregatorId: row.id,
          })),
        );
      }

      // Con id espliciti l'identity non avanza: la riallineo per i prossimi inserimenti dalla form
      await tx.execute(
        sql`SELECT setval(pg_get_serial_sequence('aggregators', 'id'), (SELECT max(id) FROM aggregators))`,
      );
    });

    process.stdout.write(
      `Caricati ${list.length} aggregatori e ${users} utenti.\n`,
    );
  } finally {
    await pool.end();
  }
}

/**
 * Messaggio d'errore senza dati personali. Gli errori di query di Drizzle
 * riportano nel messaggio la query con tutti i parametri (CF, email): qui si
 * mostra solo l'errore di Postgres (codice, messaggio, vincolo), mai `detail`,
 * che può contenere i valori della riga.
 */
function describeError(error: unknown): string {
  const pgError = (
    error instanceof Error && error.cause ? error.cause : error
  ) as {
    code?: string;
    message?: string;
    constraint?: string;
    table?: string;
  };
  if (pgError && typeof pgError === "object" && pgError.code) {
    return [
      `Postgres ${pgError.code}: ${pgError.message ?? ""}`,
      pgError.table ? `tabella ${pgError.table}` : "",
      pgError.constraint ? `vincolo ${pgError.constraint}` : "",
    ]
      .filter(Boolean)
      .join(", ");
  }
  if (error instanceof Error && !error.message.startsWith("Failed query")) {
    return error.message;
  }
  return "errore del database (dettagli omessi perché contengono dati personali)";
}

main().catch((error: unknown) => {
  process.stderr.write(
    `Caricamento degli aggregatori fallito: ${describeError(error)}\n`,
  );
  process.exitCode = 1;
});
