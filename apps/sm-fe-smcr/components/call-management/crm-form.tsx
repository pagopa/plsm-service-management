"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useFieldArray, useForm } from "react-hook-form";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FieldGroup, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { RequiredMark } from "@/components/ui/required-mark";
import type { Institution } from "@/lib/services/institution.service";
import { LoaderCircleIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import {
  CALL_FORM_PRODUCTS,
  getCrmFormDefaultValues,
  crmFormSchema,
  oggettoDelContattoOptions,
  tipologiaReferenteValues,
  type CrmFormSchema,
} from "./crm-form-schema";
import {
  createMeetingAction,
  CreateMeetingInput,
  sendToSlackAction,
  type TipologiaReferente,
} from "@/lib/actions/call-management.action";

const TIPOLOGIA_OPTIONS: { value: TipologiaReferente; label: string }[] =
  tipologiaReferenteValues.map((value) => ({
    value,
    label: value,
  }));

function toIsoDateTime(dateStr: string, timeStr: string): string {
  const normalized = timeStr.length <= 5 ? `${timeStr}:00` : timeStr;
  const local = `${dateStr}T${normalized}`;
  return new Date(local).toISOString();
}

type CRMFormProps = {
  taxCode: string;
  institutions: Institution[];
};

export default function CRMForm({ taxCode, institutions }: CRMFormProps) {
  const form = useForm<CrmFormSchema>({
    resolver: zodResolver(crmFormSchema),
    mode: "all",
    defaultValues: {
      ...getCrmFormDefaultValues(),
      institutionIdSelfcare:
        institutions.length === 1 ? institutions[0]!.id : "",
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "partecipanti",
  });

  const sendSlackNotification = form.watch("sendSlackNotification");

  const addParticipant = () => {
    append({
      nome: "",
      cognome: "",
      email: "",
      tipologiaReferente: "TECNICO",
    });
  };

  const onSubmit = async (values: CrmFormSchema) => {
    const partecipanti = values.partecipanti
      .filter((p) => p.nome.trim() && p.cognome.trim())
      .map((p) => ({
        email: p.email?.trim() || undefined,
        nome: p.nome!.trim(),
        cognome: p.cognome!.trim(),
        tipologiaReferente: p.tipologiaReferente,
      }));
    if (partecipanti.length === 0) {
      toast.error("Aggiungi almeno un partecipante con nome e cognome");
      return;
    }
    const payLoad: CreateMeetingInput = {
      dynamicsEnvironment: values.dynamicsEnvironment,
      institutionIdSelfcare: values.institutionIdSelfcare,
      productIdSelfcare: values.productId,
      partecipanti,
      subject: values.subject,
      scheduledstart: toIsoDateTime(values.startDate, values.startTime),
      scheduledend: toIsoDateTime(values.endDate, values.endTime),
      location: values.location,
      description: values.description?.trim() || undefined,
      link: values.link,
      category: values.category?.trim() || undefined,
      dataProssimoContatto: values.dataProssimoContatto || undefined,
      oggettoDelContatto: values.oggettoDelContatto,
      enableCreateContact: values.enableCreateContact,
    };

    const crmResult = await createMeetingAction(payLoad);

    const affectedFieldsText =
      !crmResult.success && crmResult.fields?.length
        ? `Campi interessati: ${crmResult.fields.join(", ")}.`
        : undefined;

    if (crmResult.success) {
      toast.success(crmResult.message ?? "Appuntamento creato con successo");
    } else {
      toast.error(crmResult.error, { description: affectedFieldsText });
    }

    if (!values.sendSlackNotification) {
      return;
    }

    const slackTarget = values.dynamicsEnvironment === "PROD" ? "prod" : "test";
    const membersText = partecipanti
      .map((p) => `${p.nome} ${p.cognome}`)
      .join(", ");

    const slackFormData = new FormData();
    slackFormData.append("name", values.subject);
    slackFormData.append("product", values.productId);
    slackFormData.append(
      "date",
      toIsoDateTime(values.startDate, values.startTime),
    );
    slackFormData.append("members", membersText);
    slackFormData.append("link", values.link);
    slackFormData.append("target", slackTarget);
    slackFormData.append("isSelfcare", String(values.isSelfcareCall));
    slackFormData.append("status", crmResult.success ? "success" : "failure");
    if (!crmResult.success) {
      const errorReason = affectedFieldsText
        ? `${crmResult.error} ${affectedFieldsText}`
        : crmResult.error;
      slackFormData.append("errorReason", errorReason);
    }

    const slackResult = await sendToSlackAction(
      { fields: {}, target: undefined, submittedAt: undefined },
      slackFormData,
    );

    const envLabel = slackTarget === "prod" ? "Produzione" : "Test";
    if (slackResult.errors?.root) {
      toast.error(`Invio Slack in ${envLabel} non riuscito.`, {
        description: slackResult.errors.root,
      });
    } else if (slackResult.errors && Object.keys(slackResult.errors).length) {
      toast.error(`Invio Slack in ${envLabel} non riuscito: dati non validi.`);
    } else {
      toast.success(`Messaggio Slack inviato in ${envLabel}.`);
    }
  };

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-6 w-full"
      >
        <p className="text-muted-foreground text-xs">
          I campi contrassegnati con <RequiredMark /> sono obbligatori.
        </p>
        <FieldSet className="pt-4">
          <FieldGroup>
            <div className="space-y-2">
              <Label>Codice Fiscale Ente</Label>
              <Input value={taxCode} readOnly disabled />
            </div>

            <FormField
              control={form.control}
              name="dynamicsEnvironment"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="dynamics-environment" required>
                    Ambiente
                  </FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger
                        id="dynamics-environment"
                        className="w-full"
                      >
                        <SelectValue placeholder="Seleziona ambiente" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="PROD">PROD</SelectItem>
                      <SelectItem value="UAT">UAT</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="subject"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="subject" required>
                    Nome Call
                  </FormLabel>
                  <FormControl>
                    <Input
                      id="subject"
                      placeholder="Oggetto riunione"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="startDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel htmlFor="startDate" required>
                      Data Inizio
                    </FormLabel>
                    <FormControl>
                      <Input id="startDate" type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="startTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel htmlFor="startTime" required>
                      Ora Inizio
                    </FormLabel>
                    <FormControl>
                      <Input id="startTime" type="time" step={60} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="endDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel htmlFor="endDate" required>
                      Data Fine
                    </FormLabel>
                    <FormControl>
                      <Input id="endDate" type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="endTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel htmlFor="endTime" required>
                      Ora Fine
                    </FormLabel>
                    <FormControl>
                      <Input id="endTime" type="time" step={60} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="productId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="product" required>
                    Prodotto
                  </FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger id="product" className="w-full">
                        <SelectValue placeholder="Seleziona prodotto" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {CALL_FORM_PRODUCTS.map(({ label, productId: id }) => (
                        <SelectItem key={id} value={id}>
                          {label} ({id})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="institutionIdSelfcare"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="institution" required>
                    Seleziona Istituzione
                  </FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value || undefined}
                    disabled={institutions.length === 0}
                  >
                    <FormControl>
                      <SelectTrigger id="institution" className="w-full">
                        <SelectValue placeholder="Seleziona Istituzione..." />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {institutions.map((inst) => (
                        <SelectItem key={inst.id} value={inst.id}>
                          {inst.description ?? inst.id}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="link"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="link" required>
                    Link al Diario
                  </FormLabel>
                  <FormControl>
                    <Input id="link" placeholder="https://..." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div>
              <div className="flex items-center justify-between mb-2">
                <Label required>Elenco Partecipanti</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addParticipant}
                  className="gap-1"
                >
                  <PlusIcon className="size-4" />
                  Aggiungi Partecipante
                </Button>
              </div>
              {form.formState.errors.partecipanti?.message && (
                <p className="text-destructive text-sm mb-2">
                  {form.formState.errors.partecipanti.message}
                </p>
              )}
              <div className="border rounded-md overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="text-left p-2 font-medium">
                        Nome <RequiredMark />
                      </th>
                      <th className="text-left p-2 font-medium">
                        Cognome <RequiredMark />
                      </th>
                      <th className="text-left p-2 font-medium">Email</th>
                      <th className="text-left p-2 font-medium">
                        Tipologia Referente <RequiredMark />
                      </th>
                      <th className="w-10 p-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {fields.map((field, index) => (
                      <tr key={field.id} className="border-b last:border-0">
                        <td className="p-2">
                          <FormField
                            control={form.control}
                            name={`partecipanti.${index}.nome`}
                            render={({ field: f }) => (
                              <FormControl>
                                <Input
                                  placeholder="Nome"
                                  className="h-8 border-0 bg-transparent shadow-none focus-visible:ring-0"
                                  {...f}
                                />
                              </FormControl>
                            )}
                          />
                        </td>
                        <td className="p-2">
                          <FormField
                            control={form.control}
                            name={`partecipanti.${index}.cognome`}
                            render={({ field: f }) => (
                              <FormControl>
                                <Input
                                  placeholder="Cognome"
                                  className="h-8 border-0 bg-transparent shadow-none focus-visible:ring-0"
                                  {...f}
                                />
                              </FormControl>
                            )}
                          />
                        </td>
                        <td className="p-2">
                          <FormField
                            control={form.control}
                            name={`partecipanti.${index}.email`}
                            render={({ field: f }) => (
                              <>
                                <FormControl>
                                  <Input
                                    type="email"
                                    placeholder="email@esempio.it"
                                    className="h-8 border-0 bg-transparent shadow-none focus-visible:ring-0"
                                    {...f}
                                  />
                                </FormControl>
                                {form.formState.errors.partecipanti?.[index]
                                  ?.email && (
                                  <p className="text-destructive text-xs mt-0.5">
                                    {
                                      form.formState.errors.partecipanti[index]
                                        ?.email?.message
                                    }
                                  </p>
                                )}
                              </>
                            )}
                          />
                        </td>
                        <td className="p-2">
                          <FormField
                            control={form.control}
                            name={`partecipanti.${index}.tipologiaReferente`}
                            render={({ field: f }) => (
                              <FormControl>
                                <Select
                                  onValueChange={f.onChange}
                                  value={f.value}
                                >
                                  <SelectTrigger className="h-8 border-0 bg-transparent shadow-none w-full min-w-[120px]">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {TIPOLOGIA_OPTIONS.map((opt) => (
                                      <SelectItem
                                        key={opt.value}
                                        value={opt.value}
                                      >
                                        {opt.label}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </FormControl>
                            )}
                          />
                        </td>
                        <td className="p-2">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 text-muted-foreground hover:text-destructive"
                            onClick={() => remove(index)}
                            disabled={fields.length <= 1}
                          >
                            <Trash2Icon className="size-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <FormField
              control={form.control}
              name="enableCreateContact"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center gap-3 space-y-0 rounded-md border p-4">
                  <FormControl>
                    <Switch
                      id="enableCreateContact"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <div className="space-y-0.5 leading-none">
                    <FormLabel
                      htmlFor="enableCreateContact"
                      className="cursor-pointer"
                    >
                      Abilita Creazione Contatto
                    </FormLabel>
                  </div>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="isSelfcareCall"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center gap-3 space-y-0 rounded-md border p-4">
                  <FormControl>
                    <Switch
                      id="isSelfcareCall"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <div className="space-y-0.5 leading-none">
                    <FormLabel
                      htmlFor="isSelfcareCall"
                      className="cursor-pointer"
                    >
                      Call Selfcare
                    </FormLabel>
                  </div>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="sendSlackNotification"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center gap-3 space-y-0 rounded-md border p-4">
                  <FormControl>
                    <Switch
                      id="sendSlackNotification"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <div className="space-y-0.5 leading-none">
                    <FormLabel
                      htmlFor="sendSlackNotification"
                      className="cursor-pointer"
                    >
                      Invia notifica Slack
                    </FormLabel>
                  </div>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="description">Descrizione</FormLabel>
                  <FormControl>
                    <Textarea
                      id="description"
                      placeholder="Descrizione"
                      rows={4}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="location"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="location" required>
                    Luogo
                  </FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger id="location" className="w-full">
                        <SelectValue placeholder="Seleziona luogo" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="call">Call</SelectItem>
                      <SelectItem value="presenza">Presenza</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="category"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="category">Prossimi Passi</FormLabel>
                  <FormControl>
                    <Input
                      id="category"
                      placeholder="Prossimi Passi"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="dataProssimoContatto"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel htmlFor="dataProssimoContatto">
                      Data prossimo contatto
                    </FormLabel>
                    <FormControl>
                      <Input id="dataProssimoContatto" type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="oggettoDelContatto"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel htmlFor="oggettoDelContatto">
                      Oggetto del contatto
                    </FormLabel>
                    <Select
                      onValueChange={(v) =>
                        field.onChange(Number.parseInt(v, 10))
                      }
                      value={
                        field.value !== undefined
                          ? String(field.value)
                          : undefined
                      }
                    >
                      <FormControl>
                        <SelectTrigger
                          id="oggettoDelContatto"
                          className="w-full"
                        >
                          <SelectValue placeholder="Seleziona oggetto del contatto" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {oggettoDelContattoOptions.map(({ value, label }) => (
                          <SelectItem key={value} value={String(value)}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </FieldGroup>
        </FieldSet>

        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? (
            <LoaderCircleIcon className="size-4 animate-spin" />
          ) : null}
          {sendSlackNotification
            ? "Crea appuntamento CRM e invia su Slack"
            : "Crea appuntamento CRM"}
        </Button>
      </form>
    </Form>
  );
}
