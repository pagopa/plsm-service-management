import { z } from "zod";

/**
 * Validazione degli enti aggregatori e dei loro utenti (SMION-920).
 * Rispecchia i vincoli delle tabelle `aggregators` e `aggregator_users`
 * (db/schema.ts): da riusare nel caricamento iniziale e nella form di SMION-922.
 */

export const AGGREGATOR_USER_ROLES = ["MANAGER", "DELEGATE"] as const;

const trimmed = () => z.string().trim().min(1);

export const aggregatorUserInputSchema = z.object({
  taxCode: z
    .string()
    .trim()
    .toUpperCase()
    .length(16, "Il codice fiscale dell'utente deve avere 16 caratteri"),
  name: trimmed(),
  surname: trimmed(),
  email: z.email(),
  role: z.enum(AGGREGATOR_USER_ROLES),
});

export const aggregatorInputSchema = z
  .object({
    /** Facoltativo: nel caricamento iniziale si mantengono gli id del config ("1".."6"). */
    id: z.coerce.number().int().positive().optional(),
    description: trimmed(),
    taxCode: z
      .string()
      .trim()
      .length(11, "Il codice fiscale deve avere 11 caratteri"),
    institutionType: trimmed(),
    origin: trimmed(),
    originId: trimmed(),
    address: trimmed(),
    city: trimmed(),
    zipCode: z
      .string()
      .trim()
      .regex(/^\d{5}$/, "Il CAP deve avere 5 cifre"),
    county: z.string().trim().toUpperCase().length(2),
    country: z.string().trim().toUpperCase().length(2).default("IT"),
    digitalAddress: z.email(),
    istatCode: z.string().trim().min(1).max(6),
    // 6 caratteri (codice univoco ufficio PA, es. MIM) o 7 (codice SDI dei GPU)
    recipientCode: z.string().trim().toUpperCase().min(6).max(7),
    vatNumber: z
      .string()
      .trim()
      .length(11, "La partita IVA deve avere 11 caratteri"),
    hasDoubleProfile: z.boolean().default(false),
    users: z.array(aggregatorUserInputSchema).min(1),
  })
  .superRefine((aggregator, ctx) => {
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
  });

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
