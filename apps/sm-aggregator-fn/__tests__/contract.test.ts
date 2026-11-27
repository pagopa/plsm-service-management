import { readFileSync } from "fs";
import { join } from "path";
import {
  AggregatorSchema,
  ERROR_CODES,
  IncrementPayloadSchema,
  ParseFieldsSchema,
  SubmitRequestSchema,
} from "../_shared/contract";

// Dati finti: mai dati reali di aggregatori o utenti nei test.
const aggregator = {
  id: "99",
  description: "Aggregatore di Test S.r.l.",
  taxCode: "00000000000",
  institutionType: "GPU",
  origin: "SELC",
  originId: "00000000000",
  address: "Via di Prova 1",
  city: "Roma",
  zipCode: "00100",
  county: "RM",
  country: "IT",
  digitalAddress: "test@pec.example",
  istatCode: "058091",
  recipientCode: "ABCDEFG",
  vatNumber: "00000000000",
  users: [
    {
      taxCode: "TSTTST80A01H501X",
      name: "Mario",
      surname: "Prova",
      email: "mario.prova@example.com",
      role: "MANAGER",
    },
  ],
};

const payload = {
  productId: "prod-pagopa",
  users: aggregator.users,
  aggregates: [
    {
      taxCode: "11111111111",
      vatNumber: "",
      address: "Via Aggregato 2",
      digitalAddress: "aggregato@pec.example",
      description: "Comune di Prova",
      originId: "11111111111",
      origin: "SELC",
      zipCode: "00100",
      city: "Roma",
      county: "RM",
      istatCode: "058091",
      geographicTaxonomies: [],
      users: [],
    },
  ],
  isAggregator: true,
  signContract: true,
  institution: {
    institutionType: "GPU",
    taxCode: "00000000000",
    origin: "SELC",
    originId: "00000000000",
    city: "Roma",
    country: "IT",
    county: "RM",
    description: "Aggregatore di Test S.r.l.",
    digitalAddress: "test@pec.example",
    address: "Via di Prova 1",
    zipCode: "00100",
    istatCode: "058091",
    geographicTaxonomies: [],
  },
  billing: {
    vatNumber: "00000000000",
    recipientCode: "ABCDEFG",
    publicServices: true,
  },
};

describe("contratto", () => {
  it("accetta un aggregatore valido", () => {
    expect(AggregatorSchema.safeParse(aggregator).success).toBe(true);
  });

  it("accetta recipientCode di 6 caratteri (MIM) e rifiuta lunghezze diverse da 6-7", () => {
    expect(
      AggregatorSchema.safeParse({ ...aggregator, recipientCode: "ABCDEF" })
        .success,
    ).toBe(true);
    expect(
      AggregatorSchema.safeParse({ ...aggregator, recipientCode: "ABCDE" })
        .success,
    ).toBe(false);
    expect(
      AggregatorSchema.safeParse({ ...aggregator, recipientCode: "ABCDEFGH" })
        .success,
    ).toBe(false);
  });

  it("rifiuta un aggregatore senza utenti", () => {
    expect(
      AggregatorSchema.safeParse({ ...aggregator, users: [] }).success,
    ).toBe(false);
  });

  it("accetta i campi di /parse e la request di /submit", () => {
    expect(
      ParseFieldsSchema.safeParse({ aggregator, doubleProfile: false }).success,
    ).toBe(true);
    expect(
      SubmitRequestSchema.safeParse({ aggregatorId: "99", payload }).success,
    ).toBe(true);
  });

  it("rifiuta un payload con valori fissi diversi da quelli dello script", () => {
    expect(IncrementPayloadSchema.safeParse(payload).success).toBe(true);
    expect(
      IncrementPayloadSchema.safeParse({ ...payload, productId: "prod-io" })
        .success,
    ).toBe(false);
    expect(
      IncrementPayloadSchema.safeParse({
        ...payload,
        billing: { ...payload.billing, publicServices: false },
      }).success,
    ).toBe(false);
  });

  it("ha gli stessi codici di errore di openapi.yaml", () => {
    const openapi = readFileSync(join(__dirname, "..", "openapi.yaml"), "utf8");
    const block = openapi.slice(
      openapi.indexOf("ErrorResponse:\n      type: object"),
    );
    const codes = [...block.matchAll(/^\s+- ([A-Z_]+)$/gm)]
      .map((m) => m[1])
      .sort();
    expect(codes).toEqual(Object.keys(ERROR_CODES).sort());
  });
});
