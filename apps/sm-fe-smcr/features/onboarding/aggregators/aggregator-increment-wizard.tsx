"use client";

import {
  ArrowLeftIcon,
  ArrowRightIcon,
  FilePlus2Icon,
  RotateCcwIcon,
} from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import {
  Stepper,
  StepperIndicator,
  StepperItem,
  StepperSeparator,
} from "@/components/ui/stepper";
import {
  type VerifyAggregatorResult,
  verifyAggregatorUniqueness,
} from "@/lib/actions/aggregators.action";
import {
  parseAggregatorIncrement,
  type ParseAggregatorIncrementResult,
  submitAggregatorIncrement,
  type SubmitAggregatorIncrementResult,
  toPayloadPreview,
} from "@/lib/aggregators/increment";
import clientLogger from "@/lib/logger/logger.client";
import type { AggregatorOption } from "@/lib/services/aggregators.service";

import { AggregatorCsvUpload } from "./aggregator-csv-upload";
import {
  AggregatorIncrementOutcome,
  canReparse,
} from "./aggregator-increment-outcome";
import {
  AggregatorIncrementReview,
  SubmitConfirmation,
} from "./aggregator-increment-review";
import { AggregatorSelection } from "./aggregator-selection";

type Step = 1 | 2 | 3;

const STEP_TITLES: Record<Step, string> = {
  1: "Ente e CSV",
  2: "Anteprima",
  3: "Esito",
};

const STEPS: Step[] = [1, 2, 3];

type Props = {
  aggregators: AggregatorOption[];
};

export function AggregatorIncrementWizard({ aggregators }: Props) {
  const [step, setStep] = useState<Step>(1);
  const [selectedId, setSelectedId] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [verification, setVerification] =
    useState<VerifyAggregatorResult | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [rejection, setRejection] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [parse, setParse] = useState<ParseAggregatorIncrementResult | null>(
    null,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submission, setSubmission] =
    useState<SubmitAggregatorIncrementResult | null>(null);
  // Blocca un secondo invio prima che lo stato isSubmitting sia renderizzato.
  const submittingRef = useRef(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousStepRef = useRef(step);

  // A ogni cambio di step: focus sul titolo del nuovo step (per gli screen
  // reader) e stepper di nuovo in vista se la pagina era scorsa più in basso.
  useEffect(() => {
    if (previousStepRef.current === step) return;
    previousStepRef.current = step;

    const container = containerRef.current;
    if (container && container.getBoundingClientRect().top < 0) {
      container.scrollIntoView({ block: "start" });
    }
    headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  const aggregatorId = Number(selectedId);
  const aggregator = aggregators.find(({ id }) => id === aggregatorId);
  const isUnique =
    verification?.ok === true && verification.status === "unique";
  const parsed = parse?.ok ? parse.data : null;
  const preview = useMemo(
    () => (parsed ? toPayloadPreview(parsed.payload) : null),
    [parsed],
  );
  const isBusy = isVerifying || isParsing || isSubmitting;

  const onSelect = async (value: string) => {
    setSelectedId(value);
    setVerification(null);
    setFile(null);
    setRejection(null);
    setParse(null);
    setIsVerifying(true);

    try {
      setVerification(await verifyAggregatorUniqueness(Number(value)));
    } catch (error) {
      void clientLogger.error(
        { error, info: { metadata: { aggregatorId: value } } },
        "verifyAggregatorUniqueness - failed",
      );
      setVerification({ ok: false, error: "internal_error" });
    } finally {
      setIsVerifying(false);
    }
  };

  const onFileChange = (next: File | null, nextRejection: string | null) => {
    setFile(next);
    setRejection(nextRejection);
    setParse(null);
  };

  // Ogni elaborazione produce un nuovo token di conferma: con esito positivo si
  // passa all'anteprima, altrimenti l'errore resta sotto il caricamento del file.
  const parseFile = async () => {
    if (!file) return;

    setParse(null);
    setIsParsing(true);

    let result: ParseAggregatorIncrementResult;
    try {
      result = await parseAggregatorIncrement(aggregatorId, file);
    } catch (error) {
      void clientLogger.error(
        { error, info: { metadata: { aggregatorId } } },
        "parseAggregatorIncrement - failed",
      );
      result = { ok: false, error: "INTERNAL_ERROR" };
    } finally {
      setIsParsing(false);
    }

    // Dall'esito (Rielabora CSV) l'invio precedente si chiude solo ora, così lo
    // step 3 resta visibile durante l'elaborazione.
    setSubmission(null);
    setParse(result);
    setStep(result.ok ? 2 : 1);
  };

  // Tornando avanti senza aver cambiato ente o file si riusa l'anteprima già
  // elaborata: un cambio di ente o file la azzera.
  const onNext = () => {
    if (parsed) {
      setStep(2);
      return;
    }
    void parseFile();
  };

  // Un solo tentativo per anteprima: dall'esito non si torna all'anteprima, per
  // inviare di nuovo serve rielaborare il CSV, così un esito incerto non diventa
  // un doppio increment.
  const onSubmit = async () => {
    if (!parsed || submittingRef.current) return;

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      setSubmission(await submitAggregatorIncrement(aggregatorId, parsed));
    } catch (error) {
      void clientLogger.error(
        { error, info: { metadata: { aggregatorId } } },
        "submitAggregatorIncrement - failed",
      );
      setSubmission({ ok: false, error: "INTERNAL_ERROR" });
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
      setStep(3);
    }
  };

  const onRestart = () => {
    setSelectedId("");
    setVerification(null);
    setFile(null);
    setRejection(null);
    setParse(null);
    setSubmission(null);
    setStep(1);
  };

  return (
    <div ref={containerRef} className="flex w-full scroll-mt-4 flex-col gap-6">
      <Stepper value={step} role="list" aria-label="Passaggi dell'increment">
        {STEPS.map((item) => (
          <StepperItem
            key={item}
            step={item}
            loading={isBusy}
            completed={item === 3 && submission?.ok === true}
            role="listitem"
            aria-current={item === step ? "step" : undefined}
            className="not-last:flex-1"
          >
            <div className="flex items-center gap-2">
              <StepperIndicator />
              <span className="group-data-[state=inactive]/step:text-muted-foreground text-sm font-medium whitespace-nowrap max-sm:sr-only">
                {STEP_TITLES[item]}
              </span>
            </div>
            {item < STEPS.length && <StepperSeparator className="mx-4" />}
          </StepperItem>
        ))}
      </Stepper>

      <section
        aria-labelledby="increment-step-title"
        className="flex flex-col gap-6"
      >
        <h2
          id="increment-step-title"
          ref={headingRef}
          tabIndex={-1}
          className="sr-only"
        >
          Passo {step} di {STEPS.length}: {STEP_TITLES[step]}
        </h2>

        {step === 1 && (
          <>
            <Card className="flex w-full flex-col gap-6 p-6">
              <AggregatorSelection
                aggregators={aggregators}
                selectedId={selectedId}
                onSelect={onSelect}
                isVerifying={isVerifying}
                verification={verification}
                disabled={isVerifying || isParsing}
              />

              {isUnique && (
                <div className="border-t pt-6">
                  <AggregatorCsvUpload
                    file={file}
                    rejection={rejection}
                    parseError={parse && !parse.ok ? parse : null}
                    disabled={isParsing}
                    onFileChange={onFileChange}
                  />
                </div>
              )}
            </Card>

            <StepActions
              end={
                <Button
                  type="button"
                  variant="pagopaprimary"
                  onClick={onNext}
                  disabled={!isUnique || !file || isBusy}
                >
                  {isParsing ? "Elaborazione in corso…" : "Avanti"}
                  {isParsing ? <Spinner /> : <ArrowRightIcon />}
                </Button>
              }
            />
          </>
        )}

        {step === 2 && parsed && (
          <>
            <AggregatorIncrementReview
              aggregatorName={aggregator?.description ?? ""}
              fileName={file?.name ?? ""}
              data={parsed}
              preview={preview}
            />

            <StepActions
              start={
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep(1)}
                  disabled={isSubmitting}
                >
                  <ArrowLeftIcon />
                  Indietro
                </Button>
              }
              // Un payload che non si può rivedere non si invia.
              end={
                preview && (
                  <SubmitConfirmation
                    stats={parsed.stats}
                    isSubmitting={isSubmitting}
                    onConfirm={onSubmit}
                  />
                )
              }
              note={
                isSubmitting &&
                "L'invio può richiedere fino a 2 minuti: attendi l'esito senza chiudere la pagina."
              }
            />
          </>
        )}

        {step === 3 && submission && (
          <>
            <AggregatorIncrementOutcome result={submission} />

            {canReparse(submission) ? (
              <StepActions
                start={
                  <Button
                    type="button"
                    variant="outline"
                    onClick={onRestart}
                    disabled={isParsing}
                  >
                    <FilePlus2Icon />
                    Nuovo caricamento
                  </Button>
                }
                end={
                  <Button
                    type="button"
                    variant="pagopaprimary"
                    onClick={() => void parseFile()}
                    disabled={isParsing}
                  >
                    {isParsing ? <Spinner /> : <RotateCcwIcon />}
                    {isParsing ? "Elaborazione in corso…" : "Rielabora CSV"}
                  </Button>
                }
              />
            ) : (
              <StepActions
                end={
                  <Button
                    type="button"
                    variant="pagopaprimary"
                    onClick={onRestart}
                  >
                    <FilePlus2Icon />
                    Nuovo caricamento
                  </Button>
                }
              />
            )}
          </>
        )}
      </section>
    </div>
  );
}

function StepActions({
  start,
  end,
  note,
}: {
  start?: ReactNode;
  end?: ReactNode;
  note?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <div>{start}</div>
        <div>{end}</div>
      </div>
      {note && (
        <p className="text-muted-foreground text-right text-xs" role="status">
          {note}
        </p>
      )}
    </div>
  );
}
