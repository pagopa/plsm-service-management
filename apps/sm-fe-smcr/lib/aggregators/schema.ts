import { z } from "zod";

export const AGGREGATOR_USER_ROLES = ["MANAGER", "DELEGATE"] as const;
export const AGGREGATOR_INSTITUTION_TYPES = ["PA", "GPU"] as const;
export const AGGREGATOR_ORIGINS = ["IPA", "SELC"] as const;

const REQUIRED = "Campo obbligatorio";

const trimmed = () => z.string().trim().min(1, REQUIRED);

const digits = (length: number, message: string) =>
  z
    .string()
    .trim()
    .regex(new RegExp(`^\\d{${length}}$`), message);

export const aggregatorUserInputSchema = z.object({
  taxCode: z
    .string()
    .trim()
    .toUpperCase()
    .length(16, "Il codice fiscale dell'utente deve avere 16 caratteri"),
  name: trimmed(),
  surname: trimmed(),
  email: z.email("Indirizzo email non valido"),
  role: z.enum(AGGREGATOR_USER_ROLES, { error: "Seleziona il ruolo" }),
});

const aggregatorFieldsSchema = z.object({
  description: trimmed(),
  taxCode: digits(11, "Il codice fiscale deve avere 11 cifre"),
  institutionType: z.enum(AGGREGATOR_INSTITUTION_TYPES, {
    error: "Seleziona il tipo di istituzione",
  }),
  origin: z.enum(AGGREGATOR_ORIGINS, { error: "Seleziona l'origine" }),
  originId: trimmed(),
  address: trimmed(),
  city: trimmed(),
  zipCode: digits(5, "Il CAP deve avere 5 cifre"),
  county: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, "La provincia deve avere 2 lettere (es. RM)"),
  country: z
    .string()
    .trim()
    .toUpperCase()
    .length(2, "Lo stato deve avere 2 lettere (es. IT)"),
  digitalAddress: z.email("Indirizzo PEC non valido"),
  istatCode: z
    .string()
    .trim()
    .regex(
      /^\d{1,6}$/,
      "Il codice ISTAT deve essere numerico (fino a 6 cifre)",
    ),
  // 6 caratteri (codice univoco ufficio PA, es. MIM) o 7 (codice SDI dei GPU)
  recipientCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^[A-Z0-9]{6,7}$/,
      "Il codice destinatario deve avere 6 o 7 caratteri alfanumerici",
    ),
  vatNumber: digits(11, "La partita IVA deve avere 11 cifre"),
  users: z
    .array(aggregatorUserInputSchema)
    .min(1, "Inserisci almeno un utente"),
});

function refineUniqueUsers(
  aggregator: { users: Array<{ taxCode: string }> },
  ctx: z.core.$RefinementCtx<{ users: Array<{ taxCode: string }> }>,
) {
  const seen = new Set<string>();
  aggregator.users.forEach((user, index) => {
    if (seen.has(user.taxCode)) {
      ctx.addIssue({
        code: "custom",
        path: ["users", index, "taxCode"],
        message: "Utente duplicato nello stesso aggregatore",
      });
    }
    seen.add(user.taxCode);
  });
}

export const aggregatorInputSchema = aggregatorFieldsSchema
  .extend({
    id: z.coerce.number().int().positive().optional(),
    country: aggregatorFieldsSchema.shape.country.default("IT"),
    hasDoubleProfile: z.boolean().default(false),
  })
  .superRefine(refineUniqueUsers);

export const aggregatorFormSchema =
  aggregatorFieldsSchema.superRefine(refineUniqueUsers);

export const aggregatorListInputSchema = z
  .array(aggregatorInputSchema)
  .min(1)
  .superRefine((list, ctx) => {
    const ids = new Set<number>();
    const taxCodes = new Set<string>();
    list.forEach((aggregator, index) => {
      if (aggregator.id !== undefined) {
        if (ids.has(aggregator.id)) {
          ctx.addIssue({
            code: "custom",
            path: [index, "id"],
            message: "id duplicato",
          });
        }
        ids.add(aggregator.id);
      }
      if (taxCodes.has(aggregator.taxCode)) {
        ctx.addIssue({
          code: "custom",
          path: [index, "taxCode"],
          message: "Codice fiscale duplicato",
        });
      }
      taxCodes.add(aggregator.taxCode);
    });
  });

export type AggregatorUserInput = z.infer<typeof aggregatorUserInputSchema>;
export type AggregatorInput = z.infer<typeof aggregatorInputSchema>;
export type AggregatorFormValues = z.infer<typeof aggregatorFormSchema>;

/**
 * Accetta sia una lista di aggregatori sia il formato di `AGGREGATORS_DATABASE`
 * di config_increment.py esportato in JSON ({ "1": {...}, "2": {...} }):
 * in quel caso la chiave diventa l'id.
 */
export function normalizeAggregatorsJson(raw: unknown): unknown {
  if (Array.isArray(raw) || raw === null || typeof raw !== "object") {
    return raw;
  }
  return Object.entries(raw as Record<string, unknown>).map(([key, value]) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? // La chiave vince su un eventuale id interno, come da contratto
        { ...(value as Record<string, unknown>), id: key }
      : value,
  );
}
