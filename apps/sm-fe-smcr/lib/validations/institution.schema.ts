import z from "zod";

export const institutionEditableFieldsSchema = z.object({
  description: z.string().trim().min(1, "Il nome dell'ente è obbligatorio."),
  address: z
    .string()
    .trim()
    .min(1, "L'indirizzo è obbligatorio.")
    .min(5, "L'indirizzo deve contenere almeno 5 caratteri."),
  zipCode: z
    .string()
    .trim()
    .min(1, "Il CAP è obbligatorio.")
    .regex(/^\d{5}$/, "Il CAP deve essere composto da 5 cifre."),
  digitalAddress: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || z.email().safeParse(value).success,
      "Inserisci un indirizzo PEC valido (es. nome@pec.it).",
    ),
  origin: z.string().trim(),
  originId: z.string().trim(),
});

export type InstitutionEditableFields = z.infer<
  typeof institutionEditableFieldsSchema
>;

export type InstitutionEditableField = keyof InstitutionEditableFields;

export function getInstitutionFieldErrors(error: z.ZodError) {
  const errors: Partial<Record<InstitutionEditableField, string>> = {};

  for (const issue of error.issues) {
    const field = issue.path[0] as InstitutionEditableField | undefined;
    if (field && !errors[field]) {
      errors[field] = issue.message;
    }
  }

  return errors;
}
