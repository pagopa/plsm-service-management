import { IncrementPayloadSchema } from "../_shared/contract";
import {
  buildIncrementPreview,
  CsvStructureError,
  NoValidRowsError,
} from "../_shared/increment";
import { aggregator, csv, HEADER, mimAggregator, row } from "./fixtures";

describe("buildIncrementPreview", () => {
  it("costruisce il payload con la mappatura dello script", () => {
    const { payload, stats } = buildIncrementPreview(
      aggregator,
      csv(row("11111111115")),
    );
    expect(IncrementPayloadSchema.safeParse(payload).success).toBe(true);
    expect(stats).toEqual({
      totalRows: 1,
      included: 1,
      duplicatesRemoved: 0,
      invalidRows: 0,
    });
    expect(payload.aggregates[0]).toEqual({
      taxCode: "11111111115",
      vatNumber: "11111111115",
      geographicTaxonomies: [],
      address: "Via Uno 1",
      digitalAddress: "ente11111111115@pec.example",
      description: "Ente 11111111115",
      originId: "11111111115",
      origin: "SELC",
      zipCode: "20100",
      city: "Milano",
      county: "MI",
      istatCode: "015146",
      users: [],
    });
    expect(payload.users).toEqual(aggregator.users);
    expect(payload.institution.taxCode).toBe(aggregator.taxCode);
    expect(payload.billing).toEqual({
      vatNumber: aggregator.vatNumber,
      recipientCode: aggregator.recipientCode,
      publicServices: true,
    });
  });

  it("tiene la prima occorrenza di un Codice Fiscale duplicato", () => {
    const { payload, stats } = buildIncrementPreview(
      aggregator,
      csv(
        row("11111111115"),
        row("22222222220"),
        row("11111111115", { city: "Torino" }),
      ),
    );
    expect(payload.aggregates.map((a) => a.taxCode)).toEqual([
      "11111111115",
      "22222222220",
    ]);
    expect(payload.aggregates[0]?.city).toBe("Milano");
    expect(stats.duplicatesRemoved).toBe(1);
  });

  it("scarta le righe con campi obbligatori vuoti e indica riga e campi", () => {
    const { stats, invalidRows } = buildIncrementPreview(
      aggregator,
      csv(
        row("11111111115"),
        row("", { pec: "" }),
        row("33333333335", { cap: "" }),
      ),
    );
    expect(stats).toEqual({
      totalRows: 3,
      included: 1,
      duplicatesRemoved: 0,
      invalidRows: 2,
    });
    expect(invalidRows).toEqual([
      { row: 3, missingFields: ["Codice Fiscale", "PEC"], invalidFields: [] },
      { row: 4, missingFields: ["CAP"], invalidFields: [] },
    ]);
  });

  it("scarta ed elenca le righe con Codice Fiscale non valido, senza il valore", () => {
    const { payload, stats, invalidRows } = buildIncrementPreview(
      aggregator,
      csv(
        row("11111111115"),
        row("1111111115"), // 10 cifre: zero iniziale perso da Excel
        row("11111111111"), // cifra di controllo sbagliata
        row("CF-NON-VALIDO"),
      ),
    );
    expect(stats).toMatchObject({ included: 1, invalidRows: 3 });
    expect(payload.aggregates.map((a) => a.taxCode)).toEqual(["11111111115"]);
    expect(invalidRows).toEqual([
      {
        row: 3,
        missingFields: [],
        invalidFields: [{ field: "Codice Fiscale", reason: "TAX_CODE_FORMAT" }],
      },
      {
        row: 4,
        missingFields: [],
        invalidFields: [
          { field: "Codice Fiscale", reason: "TAX_CODE_CHECKSUM" },
        ],
      },
      {
        row: 5,
        missingFields: [],
        invalidFields: [{ field: "Codice Fiscale", reason: "TAX_CODE_FORMAT" }],
      },
    ]);
  });

  it("accetta il CF di persona fisica e lo porta in maiuscolo", () => {
    const { payload } = buildIncrementPreview(
      aggregator,
      csv(row("tstprv80a01h501a")),
    );
    expect(payload.aggregates[0]).toMatchObject({
      taxCode: "TSTPRV80A01H501A",
      originId: "TSTPRV80A01H501A",
    });
  });

  it("lascia vuoti P.IVA e Codice Istat come lo script", () => {
    const { payload } = buildIncrementPreview(
      aggregator,
      csv(row("11111111115", { vat: "", istat: "" })),
    );
    expect(payload.aggregates[0]).toMatchObject({
      vatNumber: "",
      istatCode: "",
    });
  });

  it("fa trim di intestazioni e valori, accetta BOM, \\r\\n e righe vuote", () => {
    const text =
      "﻿" +
      HEADER.split(",")
        .map((h) => ` ${h} `)
        .join(",") +
      "\r\n\r\n" +
      row(" 11111111115 ", { city: "  Milano  " }) +
      "\r\n";
    const { payload } = buildIncrementPreview(aggregator, text);
    expect(payload.aggregates[0]).toMatchObject({
      taxCode: "11111111115",
      city: "Milano",
    });
  });

  it("ignora le colonne senza intestazione e gestisce righe corte", () => {
    const text = `${HEADER},\n${row("11111111115")},extra\nEnte corto,x@pec.example,22222222220\n`;
    const { stats, invalidRows } = buildIncrementPreview(aggregator, text);
    expect(stats.included).toBe(1);
    expect(invalidRows[0]?.row).toBe(3);
  });

  it("riconosce il separatore ;", () => {
    const text = csv(row("11111111115")).replace(/,/g, ";");
    expect(buildIncrementPreview(aggregator, text).stats.included).toBe(1);
  });

  it("per il MIM usa Cod IPA come originId e origin IPA", () => {
    const text = `${HEADER},Cod IPA\n${row("11111111115")},ipa_1\n`;
    const { payload } = buildIncrementPreview(mimAggregator, text);
    expect(payload.aggregates[0]).toMatchObject({
      originId: "ipa_1",
      origin: "IPA",
    });
    expect(payload.institution.origin).toBe("IPA");
  });

  it("per il MIM richiede la colonna e il valore di Cod IPA", () => {
    expect(() =>
      buildIncrementPreview(mimAggregator, csv(row("11111111115"))),
    ).toThrow(
      expect.objectContaining({ details: { missingColumns: ["Cod IPA"] } }),
    );
    const text = `${HEADER},Cod IPA\n${row("11111111115")},\n`;
    expect(() => buildIncrementPreview(mimAggregator, text)).toThrow(
      NoValidRowsError,
    );
  });

  it("dà errore di struttura se mancano colonne, con l'elenco", () => {
    const text = HEADER.replace(",PEC", "") + "\nx\n";
    try {
      buildIncrementPreview(aggregator, text);
      throw new Error("doveva fallire");
    } catch (error) {
      expect(error).toBeInstanceOf(CsvStructureError);
      expect((error as CsvStructureError).details).toEqual({
        missingColumns: ["PEC"],
      });
    }
  });

  it("dà errore di struttura se il file è vuoto o non leggibile", () => {
    expect(() => buildIncrementPreview(aggregator, "  \n")).toThrow(
      CsvStructureError,
    );
    expect(() =>
      buildIncrementPreview(aggregator, `${HEADER}\n"non chiusa\n`),
    ).toThrow(CsvStructureError);
  });

  it("dà NO_VALID_ROWS se non resta nessuna riga, con i dettagli", () => {
    try {
      buildIncrementPreview(aggregator, csv(row("", { pec: "" })));
      throw new Error("doveva fallire");
    } catch (error) {
      expect(error).toBeInstanceOf(NoValidRowsError);
      expect((error as NoValidRowsError).result.stats.invalidRows).toBe(1);
    }
  });
});
