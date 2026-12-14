import type { Aggregator } from "../_shared/contract";

// Dati finti: mai dati reali di aggregatori, aggregati o utenti nei test.

export const aggregator: Aggregator = {
  id: "1",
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

export const mimAggregator: Aggregator = {
  ...aggregator,
  institutionType: "PA",
  origin: "IPA",
  originId: "e_prova",
  recipientCode: "ABC123",
};

export const HEADER =
  "Ragione Sociale,PEC,Codice Fiscale,P.IVA,Sede legale - Indirizzo,Sede legale - Città,Sede legale - Provincia (sigla),CAP,Codice Istat";

export function row(
  cf: string,
  overrides: Partial<Record<string, string>> = {},
) {
  const values = {
    description: `Ente ${cf}`,
    pec: `ente${cf}@pec.example`,
    vat: cf,
    address: "Via Uno 1",
    city: "Milano",
    county: "MI",
    cap: "20100",
    istat: "015146",
    ...overrides,
  };
  return [
    values.description,
    values.pec,
    cf,
    values.vat,
    values.address,
    values.city,
    values.county,
    values.cap,
    values.istat,
  ].join(",");
}

export const csv = (...lines: string[]) => [HEADER, ...lines].join("\n") + "\n";
