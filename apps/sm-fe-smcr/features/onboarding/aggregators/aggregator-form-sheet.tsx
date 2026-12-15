"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircleIcon, PlusIcon, Trash2Icon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import {
  type Control,
  type DefaultValues,
  type FieldPathByValue,
  useFieldArray,
  useForm,
} from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  createAggregatorAction,
  type SaveAggregatorActionErrorCode,
  updateAggregatorAction,
} from "@/lib/actions/aggregators.action";
import {
  AGGREGATOR_INSTITUTION_TYPES,
  AGGREGATOR_ORIGINS,
  AGGREGATOR_USER_ROLES,
  aggregatorFormSchema,
  type AggregatorFormValues,
} from "@/lib/aggregators/schema";
import clientLogger from "@/lib/logger/logger.client";
import type { AggregatorDetail } from "@/lib/services/aggregators.service";

const INSTITUTION_TYPE_LABELS: Record<
  (typeof AGGREGATOR_INSTITUTION_TYPES)[number],
  string
> = {
  PA: "PA – Pubblica Amministrazione",
  GPU: "GPU – Gestore di Pubblico Servizio",
};

const ROLE_LABELS: Record<(typeof AGGREGATOR_USER_ROLES)[number], string> = {
  MANAGER: "Manager",
  DELEGATE: "Delegato",
};

const INSTITUTION_TYPE_OPTIONS = AGGREGATOR_INSTITUTION_TYPES.map((value) => ({
  value,
  label: INSTITUTION_TYPE_LABELS[value],
}));

const ORIGIN_OPTIONS = AGGREGATOR_ORIGINS.map((value) => ({
  value,
  label: value,
}));

const ROLE_OPTIONS = AGGREGATOR_USER_ROLES.map((value) => ({
  value,
  label: ROLE_LABELS[value],
}));

const saveErrorMessages: Record<SaveAggregatorActionErrorCode, string> = {
  operator_not_authorized:
    "Non hai i permessi per salvare gli enti aggregatori.",
  validation_error: "Errore durante il salvataggio: controlla i dati inseriti.",
  tax_code_taken: "Esiste già un ente aggregatore con questo codice fiscale.",
  aggregator_not_found:
    "Errore durante il salvataggio: l'ente non esiste più, ricarica la pagina.",
  internal_error: "Errore durante il salvataggio.",
};

type UserFormValues = AggregatorFormValues["users"][number];

const emptyUser = (): UserFormValues => ({
  taxCode: "",
  name: "",
  surname: "",
  email: "",
  role: "MANAGER",
});

function pick<T extends string>(
  values: readonly T[],
  value: string,
): T | undefined {
  return values.find((item) => item === value);
}

function toDefaultValues(
  aggregator: AggregatorDetail | null,
): DefaultValues<AggregatorFormValues> {
  if (!aggregator) {
    return {
      description: "",
      taxCode: "",
      originId: "",
      address: "",
      city: "",
      zipCode: "",
      county: "",
      country: "IT",
      digitalAddress: "",
      istatCode: "",
      recipientCode: "",
      vatNumber: "",
      users: [emptyUser()],
    };
  }

  return {
    description: aggregator.description,
    taxCode: aggregator.taxCode,
    institutionType: pick(
      AGGREGATOR_INSTITUTION_TYPES,
      aggregator.institutionType,
    ),
    origin: pick(AGGREGATOR_ORIGINS, aggregator.origin),
    originId: aggregator.originId,
    address: aggregator.address,
    city: aggregator.city,
    zipCode: aggregator.zipCode,
    county: aggregator.county,
    country: aggregator.country,
    digitalAddress: aggregator.digitalAddress,
    istatCode: aggregator.istatCode,
    recipientCode: aggregator.recipientCode,
    vatNumber: aggregator.vatNumber,
    users: aggregator.users.map((user) => ({
      taxCode: user.taxCode,
      name: user.name,
      surname: user.surname,
      email: user.email,
      role: pick(AGGREGATOR_USER_ROLES, user.role),
    })),
  };
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null = inserimento, altrimenti modifica dell'ente. */
  aggregator: AggregatorDetail | null;
};

export function AggregatorFormSheet({ open, onOpenChange, aggregator }: Props) {
  const isEdit = aggregator !== null;
  const form = useForm<AggregatorFormValues>({
    resolver: zodResolver(aggregatorFormSchema),
    mode: "onTouched",
    defaultValues: toDefaultValues(aggregator),
  });
  const users = useFieldArray({ control: form.control, name: "users" });
  const { isSubmitting, isValid } = form.formState;
  const { control } = form;

  const onSubmit = async (values: AggregatorFormValues) => {
    try {
      const result = aggregator
        ? await updateAggregatorAction(aggregator.id, values)
        : await createAggregatorAction(values);

      if (result.ok) {
        toast.success("Ente salvato con successo");
        onOpenChange(false);
        return;
      }

      if (result.error === "tax_code_taken") {
        form.setError("taxCode", {
          type: "server",
          message: saveErrorMessages.tax_code_taken,
        });
      }
      toast.error(saveErrorMessages[result.error]);
    } catch (error) {
      void clientLogger.error(
        { error, info: { metadata: { aggregatorId: aggregator?.id } } },
        "saveAggregator - failed",
      );
      toast.error(saveErrorMessages.internal_error);
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isSubmitting) onOpenChange(nextOpen);
      }}
    >
      <SheetContent className="w-full gap-0 sm:max-w-2xl" closeLabel="Chiudi">
        <SheetHeader className="border-b">
          <SheetTitle>
            {isEdit ? "Modifica ente aggregatore" : "Aggiungi ente aggregatore"}
          </SheetTitle>
          <SheetDescription>
            {isEdit
              ? "Aggiorna l'anagrafica e gli utenti dell'ente."
              : "Censisci un nuovo ente aggregatore con i suoi utenti."}
          </SheetDescription>
        </SheetHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            noValidate
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="flex-1 space-y-6 overflow-y-auto p-4">
              <p className="text-muted-foreground text-xs">
                I campi contrassegnati con <RequiredMark /> sono obbligatori.
              </p>

              <FormSection title="Anagrafica">
                {aggregator && (
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="aggregator-id">ID ente</Label>
                    <Input
                      id="aggregator-id"
                      value={aggregator.id}
                      disabled
                      readOnly
                    />
                  </div>
                )}
                <TextField
                  control={control}
                  name="description"
                  label="Descrizione / Ragione sociale"
                  className="sm:col-span-2"
                />
                <TextField
                  control={control}
                  name="taxCode"
                  label="Codice fiscale"
                  inputMode="numeric"
                  maxLength={11}
                />
                <TextField
                  control={control}
                  name="vatNumber"
                  label="Partita IVA"
                  inputMode="numeric"
                  maxLength={11}
                />
                <SelectField
                  control={control}
                  name="institutionType"
                  label="Tipo istituzione"
                  placeholder="Seleziona il tipo"
                  options={INSTITUTION_TYPE_OPTIONS}
                />
                <SelectField
                  control={control}
                  name="origin"
                  label="Origine"
                  placeholder="Seleziona l'origine"
                  options={ORIGIN_OPTIONS}
                />
                <TextField
                  control={control}
                  name="originId"
                  label="ID origine"
                  className="sm:col-span-2"
                />
              </FormSection>

              <FormSection title="Sede legale">
                <TextField
                  control={control}
                  name="address"
                  label="Indirizzo"
                  placeholder="Via e numero civico"
                  className="sm:col-span-2"
                />
                <TextField control={control} name="city" label="Comune" />
                <TextField
                  control={control}
                  name="zipCode"
                  label="CAP"
                  inputMode="numeric"
                  maxLength={5}
                />
                <TextField
                  control={control}
                  name="county"
                  label="Provincia"
                  placeholder="Es. RM"
                  maxLength={2}
                  inputClassName="uppercase"
                />
                <TextField
                  control={control}
                  name="country"
                  label="Stato"
                  readOnly
                  inputClassName="bg-muted"
                />
                <TextField
                  control={control}
                  name="istatCode"
                  label="Codice ISTAT"
                  inputMode="numeric"
                  maxLength={6}
                />
              </FormSection>

              <FormSection title="Contatti e fatturazione">
                <TextField
                  control={control}
                  name="digitalAddress"
                  label="Indirizzo PEC"
                  type="email"
                />
                <TextField
                  control={control}
                  name="recipientCode"
                  label="Codice destinatario SDI"
                  maxLength={7}
                  inputClassName="uppercase"
                />
              </FormSection>

              <section className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold">Utenti</h3>
                    <p className="text-muted-foreground text-xs">
                      Manager e delegati dell&apos;ente aggregatore.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => users.append(emptyUser())}
                  >
                    <PlusIcon className="size-4" />
                    Aggiungi utente
                  </Button>
                </div>

                {users.fields.map((user, index) => (
                  <div
                    key={user.id}
                    className="space-y-3 rounded-lg border p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">
                        Utente {index + 1}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Rimuovi utente ${index + 1}`}
                        disabled={users.fields.length === 1}
                        onClick={() => users.remove(index)}
                      >
                        <Trash2Icon className="size-4" />
                      </Button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <TextField
                        control={control}
                        name={`users.${index}.name`}
                        label="Nome"
                      />
                      <TextField
                        control={control}
                        name={`users.${index}.surname`}
                        label="Cognome"
                      />
                      <TextField
                        control={control}
                        name={`users.${index}.taxCode`}
                        label="Codice fiscale"
                        maxLength={16}
                        inputClassName="uppercase"
                      />
                      <SelectField
                        control={control}
                        name={`users.${index}.role`}
                        label="Ruolo"
                        placeholder="Seleziona il ruolo"
                        options={ROLE_OPTIONS}
                      />
                      <TextField
                        control={control}
                        name={`users.${index}.email`}
                        label="Email"
                        type="email"
                        className="sm:col-span-2"
                      />
                    </div>
                  </div>
                ))}
              </section>
            </div>

            <SheetFooter className="flex-row justify-end border-t">
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => onOpenChange(false)}
              >
                Annulla
              </Button>
              <Button
                type="submit"
                variant="pagopaprimary"
                disabled={!isValid || isSubmitting}
                aria-busy={isSubmitting}
              >
                {isSubmitting && (
                  <LoaderCircleIcon className="size-4 animate-spin" />
                )}
                {isEdit ? "Salva modifiche" : "Salva ente"}
              </Button>
            </SheetFooter>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}

function FormSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h3 className="text-sm font-semibold">{title}</h3>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function RequiredMark() {
  return (
    <span aria-hidden="true" className="text-destructive">
      *
    </span>
  );
}

type StringFieldName = FieldPathByValue<AggregatorFormValues, string>;

type TextFieldProps = Omit<
  ComponentProps<typeof Input>,
  "name" | "className"
> & {
  control: Control<AggregatorFormValues>;
  name: StringFieldName;
  label: string;
  className?: string;
  inputClassName?: string;
};

function TextField({
  control,
  name,
  label,
  className,
  inputClassName,
  ...inputProps
}: TextFieldProps) {
  const required = !inputProps.readOnly;

  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel className="gap-0.5">
            {label}
            {required && <RequiredMark />}
          </FormLabel>
          <FormControl>
            <Input
              {...inputProps}
              {...field}
              aria-required={required}
              className={inputClassName}
              autoComplete="off"
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

type SelectFieldProps = {
  control: Control<AggregatorFormValues>;
  name: StringFieldName;
  label: string;
  placeholder: string;
  options: ReadonlyArray<{ value: string; label: string }>;
};

function SelectField({
  control,
  name,
  label,
  placeholder,
  options,
}: SelectFieldProps) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel className="gap-0.5">
            {label}
            <RequiredMark />
          </FormLabel>
          <Select
            name={field.name}
            value={field.value ?? ""}
            onValueChange={field.onChange}
            onOpenChange={(isOpen) => {
              if (!isOpen) field.onBlur();
            }}
          >
            <FormControl>
              <SelectTrigger ref={field.ref} aria-required className="w-full">
                <SelectValue placeholder={placeholder} />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
