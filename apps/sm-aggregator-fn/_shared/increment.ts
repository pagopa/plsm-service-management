// =============================================================================
// Porting di increment_finale.py (SMION-928): CSV degli aggregati → payload
// dell'API Selfcare onboarding/aggregation/increment.
//
// Uguale allo script:
// - intestazioni e valori con trim, colonne senza intestazione ignorate, BOM accettato
// - mappatura colonne → aggregates[] e parte fissa del payload
// - P.IVA e Codice Istat vuoti restano "" (come row.get(..., ''))
//
// In più rispetto allo script (SMION-928):
// - 400 se manca una colonna attesa (lo script produceva campi vuoti in silenzio)
// - deduplica per Codice Fiscale: resta la prima occorrenza
// - righe con campi obbligatori vuoti scartate ed elencate (lo script saltava solo
//   quelle senza CF, senza dirlo)
// - aggregatore con origin IPA (MIM): originId = Cod IPA e origin = IPA
//   (lo script si modificava a mano alle righe 41-42)
// - righe con meno colonne dell'intestazione gestite (lo script andava in errore)
// - separatore ";" riconosciuto (export Excel in italiano)
// - Codice Fiscale validato (11 cifre o 16 caratteri, con controllo): le righe con
//   CF non valido sono scartate ed elencate, il CF va in maiuscolo nel payload
// =============================================================================

import { parse } from "csv-parse/sync";
import {
  CSV_COLUMN_IPA,
  CSV_COLUMNS,
  CSV_REQUIRED_VALUES,
  type Aggregate,
  type Aggregator,
  type IncrementPayload,
  type ParseResponse,
} from "./contract";
import { validateTaxCode } from "./taxCode";

export class CsvStructureError extends Error {
  constructor(
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "CsvStructureError";
  }
}

export class NoValidRowsError extends Error {
  constructor(public readonly result: Omit<ParseResponse, "payload">) {
    super("Nessuna riga valida dopo deduplica e controllo dei campi");
    this.name = "NoValidRowsError";
  }
}

type CsvRow = { line: number; values: Record<string, string> };

/** ";" solo se l'intestazione ha ";" e nessuna ",": altrimenti "," come lo script. */
function detectDelimiter(text: string): string {
  const header = text.split(/\r?\n/, 1)[0] ?? "";
  return header.includes(";") && !header.includes(",") ? ";" : ",";
}

export function readCsv(text: string): { columns: string[]; rows: CsvRow[] } {
  if (!text.trim()) {
    throw new CsvStructureError("Il file CSV è vuoto");
  }

  let columns: string[] = [];
  let records: Array<{
    record: Record<string, string>;
    info: { lines: number };
  }>;
  try {
    records = parse(text, {
      bom: true,
      delimiter: detectDelimiter(text),
      trim: true,
      skip_empty_lines: true,
      relax_column_count: true,
      info: true,
      columns: (header: string[]) => {
        columns = header.map((name) => name.trim()).filter(Boolean);
        // Le colonne senza intestazione vengono saltate (come `if k` nello script)
        return header.map((name) => name.trim() || false);
      },
    });
  } catch (error) {
    throw new CsvStructureError("Il file CSV non è leggibile", {
      reason: error instanceof Error ? error.message : String(error),
    });
  }

  return {
    columns,
    rows: records.map(({ record, info }) => ({
      line: info.lines,
      values: Object.fromEntries(
        Object.entries(record).map(([key, value]) => [key, value ?? ""]),
      ),
    })),
  };
}

function toAggregate(
  values: Record<string, string>,
  isIpa: boolean,
): Aggregate {
  const taxCode = (values["Codice Fiscale"] ?? "").toUpperCase();
  return {
    taxCode,
    vatNumber: values["P.IVA"] ?? "",
    geographicTaxonomies: [],
    address: values["Sede legale - Indirizzo"] ?? "",
    digitalAddress: values["PEC"] ?? "",
    description: values["Ragione Sociale"] ?? "",
    originId: isIpa ? (values[CSV_COLUMN_IPA] ?? "") : taxCode,
    origin: isIpa ? "IPA" : "SELC",
    zipCode: values["CAP"] ?? "",
    city: values["Sede legale - Città"] ?? "",
    county: values["Sede legale - Provincia (sigla)"] ?? "",
    istatCode: values["Codice Istat"] ?? "",
    users: [],
  };
}

export function buildPayload(
  aggregator: Aggregator,
  aggregates: Aggregate[],
): IncrementPayload {
  return {
    productId: "prod-pagopa",
    users: aggregator.users,
    aggregates,
    isAggregator: true,
    signContract: true,
    institution: {
      institutionType: aggregator.institutionType,
      taxCode: aggregator.taxCode,
      origin: aggregator.origin,
      originId: aggregator.originId,
      city: aggregator.city,
      country: aggregator.country,
      county: aggregator.county,
      description: aggregator.description,
      digitalAddress: aggregator.digitalAddress,
      address: aggregator.address,
      zipCode: aggregator.zipCode,
      istatCode: aggregator.istatCode,
      geographicTaxonomies: [],
    },
    billing: {
      vatNumber: aggregator.vatNumber,
      recipientCode: aggregator.recipientCode,
      publicServices: true,
    },
  };
}

/**
 * Anteprima di /parse. Lancia CsvStructureError (400 INVALID_CSV_STRUCTURE) o
 * NoValidRowsError (400 NO_VALID_ROWS).
 */
export function buildIncrementPreview(
  aggregator: Aggregator,
  csvText: string,
): ParseResponse {
  const isIpa = aggregator.origin === "IPA";
  const { columns, rows } = readCsv(csvText);

  const expected: string[] = [
    ...CSV_COLUMNS,
    ...(isIpa ? [CSV_COLUMN_IPA] : []),
  ];
  const missingColumns = expected.filter((name) => !columns.includes(name));
  if (missingColumns.length > 0) {
    throw new CsvStructureError("Colonne mancanti nel CSV", { missingColumns });
  }

  const required: string[] = [
    ...CSV_REQUIRED_VALUES,
    ...(isIpa ? [CSV_COLUMN_IPA] : []),
  ];
  const seen = new Set<string>();
  const aggregates: Aggregate[] = [];
  const invalidRows: ParseResponse["invalidRows"] = [];
  let duplicatesRemoved = 0;

  for (const { line, values } of rows) {
    const missingFields = required.filter((name) => !values[name]);
    const taxCode = (values["Codice Fiscale"] ?? "").toUpperCase();
    const taxCodeError = taxCode ? validateTaxCode(taxCode) : null;
    const invalidFields = taxCodeError
      ? [{ field: "Codice Fiscale", reason: taxCodeError }]
      : [];
    if (missingFields.length > 0 || invalidFields.length > 0) {
      invalidRows.push({ row: line, missingFields, invalidFields });
      continue;
    }
    if (seen.has(taxCode)) {
      duplicatesRemoved++;
      continue;
    }
    seen.add(taxCode);
    aggregates.push(toAggregate(values, isIpa));
  }

  const stats = {
    totalRows: rows.length,
    included: aggregates.length,
    duplicatesRemoved,
    invalidRows: invalidRows.length,
  };

  if (aggregates.length === 0) {
    throw new NoValidRowsError({ stats, invalidRows });
  }

  return { payload: buildPayload(aggregator, aggregates), stats, invalidRows };
}
