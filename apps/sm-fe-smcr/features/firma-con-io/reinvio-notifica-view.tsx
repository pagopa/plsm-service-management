"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2Icon, SendIcon, XCircleIcon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import {
  type OutcomeNotificationErrorCode,
  sendSignatureOutcomeNotification,
} from "@/lib/services/firma-con-io-outcome-notification.service";

const ReinvioNotificaSchema = z.object({
  signatureRequestId: z.string().trim().min(1, "Campo obbligatorio"),
});

type ReinvioNotificaForm = z.infer<typeof ReinvioNotificaSchema>;

const errorMessages: Record<OutcomeNotificationErrorCode, string> = {
  operator_not_authorized:
    "Non hai i permessi per inviare manualmente le notifiche di firma.",
  bad_request: "Richiesta in stato non valido o notifica già inviata.",
  unauthorized: "Autenticazione fallita.",
  forbidden:
    "Impossibile inviare: il cittadino ha disattivato le notifiche per questo servizio.",
  not_found: "Identificativo richiesta di firma non trovato.",
  internal_error:
    "Errore interno durante l'invio del messaggio a IO o il salvataggio dello stato.",
};

type Outcome =
  | { kind: "success"; messageId: string }
  | { kind: "error"; message: string };

export function ReinvioNotificaView() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const form = useForm<ReinvioNotificaForm>({
    resolver: zodResolver(ReinvioNotificaSchema),
    defaultValues: { signatureRequestId: "" },
  });

  const onSubmit = async ({ signatureRequestId }: ReinvioNotificaForm) => {
    if (isSubmitting) return;

    setIsSubmitting(true);
    setOutcome(null);

    try {
      const result = await sendSignatureOutcomeNotification(signatureRequestId);
      setOutcome(
        result.ok
          ? { kind: "success", messageId: result.messageId }
          : { kind: "error", message: errorMessages[result.error] },
      );
    } catch {
      setOutcome({ kind: "error", message: errorMessages.internal_error });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex w-full justify-center">
      <Card className="flex w-full max-w-xl flex-col gap-6 p-6">
        <div>
          <h1 className="text-lg font-semibold">Reinvio Manuale Notifiche</h1>
          <p className="text-muted-foreground text-sm">
            Invia manualmente a IO l&apos;esito di una richiesta di firma in
            stato SIGNED o REJECTED.
          </p>
        </div>

        <Form {...form}>
          <form
            className="flex flex-col gap-4"
            onSubmit={form.handleSubmit(onSubmit)}
            noValidate
          >
            <FormField
              control={form.control}
              name="signatureRequestId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>signatureRequestId</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="ID della signature request"
                      autoComplete="off"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button
              type="submit"
              variant="pagopaprimary"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
            >
              {isSubmitting ? <Spinner /> : <SendIcon className="size-4" />}
              Invia esito
            </Button>
          </form>
        </Form>

        {outcome?.kind === "success" && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-md border border-l-4 border-l-green-600 px-4 py-3"
          >
            <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-green-600" />
            <div className="text-sm">
              <p className="font-medium">Notifica inviata con successo.</p>
              <p className="break-all">
                Message ID: <span className="font-mono">{outcome.messageId}</span>
              </p>
            </div>
          </div>
        )}

        {outcome?.kind === "error" && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-md border border-l-4 border-l-red-600 px-4 py-3"
          >
            <XCircleIcon className="mt-0.5 size-4 shrink-0 text-red-600" />
            <p className="text-sm">{outcome.message}</p>
          </div>
        )}
      </Card>
    </div>
  );
}
