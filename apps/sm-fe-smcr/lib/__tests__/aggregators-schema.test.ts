import example from "../../scripts/aggregators.example.json";
import {
  aggregatorInputSchema,
  aggregatorListInputSchema,
  normalizeAggregatorsJson,
} from "../aggregators/schema";

function at<T>(list: readonly T[], index: number): T {
  const item = list[index];
  if (item === undefined) throw new Error(`Esempio ${index} mancante`);
  return item;
}

const mim: Record<string, unknown> = at(example, 0);
const base = at(example, 1);
const baseUser = at(base.users, 0);

function without(source: Record<string, unknown>, ...keys: string[]) {
  const copy = { ...source };
  for (const key of keys) delete copy[key];
  return copy;
}

describe("aggregatorInputSchema", () => {
  it("accetta i dati d'esempio", () => {
    expect(aggregatorListInputSchema.safeParse(example).success).toBe(true);
  });

  it("accetta recipientCode di 6 (PA) e 7 (SDI) caratteri, non 5 né 8", () => {
    for (const [code, ok] of [
      ["ABC123", true],
      ["ABCD123", true],
      ["AB123", false],
      ["ABCDE123", false],
    ] as const) {
      expect(
        aggregatorInputSchema.safeParse({ ...base, recipientCode: code })
          .success,
      ).toBe(ok);
    }
  });

  it("mette hasDoubleProfile a false e country a IT se mancano", () => {
    const parsed = aggregatorInputSchema.parse(
      without(base, "hasDoubleProfile", "country"),
    );
    expect(parsed.hasDoubleProfile).toBe(false);
    expect(parsed.country).toBe("IT");
  });

  it("rifiuta ruoli diversi da MANAGER e DELEGATE", () => {
    const users = [{ ...baseUser, role: "ADMIN_EA" }];
    expect(aggregatorInputSchema.safeParse({ ...base, users }).success).toBe(
      false,
    );
  });

  it("rifiuta un aggregatore senza utenti", () => {
    expect(
      aggregatorInputSchema.safeParse({ ...base, users: [] }).success,
    ).toBe(false);
  });

  it("rifiuta lo stesso utente due volte nello stesso aggregatore", () => {
    const users = [baseUser, { ...baseUser, role: "DELEGATE" }];
    expect(aggregatorInputSchema.safeParse({ ...base, users }).success).toBe(
      false,
    );
  });
});

describe("aggregatorListInputSchema", () => {
  it("rifiuta id o codici fiscali duplicati", () => {
    expect(
      aggregatorListInputSchema.safeParse([mim, { ...base, id: 1 }]).success,
    ).toBe(false);
    expect(
      aggregatorListInputSchema.safeParse([
        mim,
        { ...base, taxCode: mim.taxCode },
      ]).success,
    ).toBe(false);
  });
});

describe("normalizeAggregatorsJson", () => {
  it("trasforma il dizionario del config in lista con la chiave come id", () => {
    const list = aggregatorListInputSchema.parse(
      normalizeAggregatorsJson({ "3": without(base, "id") }),
    );
    expect(at(list, 0).id).toBe(3);
  });

  it("usa la chiave come id anche se il valore ne contiene un altro", () => {
    const list = aggregatorListInputSchema.parse(
      normalizeAggregatorsJson({ "3": { ...base, id: 2 } }),
    );
    expect(at(list, 0).id).toBe(3);
  });

  it("lascia invariata una lista", () => {
    expect(normalizeAggregatorsJson(example)).toBe(example);
  });
});
