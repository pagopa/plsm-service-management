"use client";

import { cn } from "@/lib/utils";
import { LoaderCircleIcon } from "lucide-react";
import * as React from "react";
import { createContext, useContext } from "react";

// Types
type StepState = "active" | "completed" | "inactive";

type StepperContextValue = {
  activeStep: number;
};

type StepItemContextValue = {
  step: number;
  state: StepState;
  isLoading: boolean;
};

// Contexts
const StepperContext = createContext<StepperContextValue | undefined>(
  undefined,
);
const StepItemContext = createContext<StepItemContextValue | undefined>(
  undefined,
);

const useStepper = () => {
  const context = useContext(StepperContext);
  if (!context) {
    throw new Error("useStepper must be used within a Stepper");
  }
  return context;
};

const useStepItem = () => {
  const context = useContext(StepItemContext);
  if (!context) {
    throw new Error("useStepItem must be used within a StepperItem");
  }
  return context;
};

// Stepper
interface StepperProps extends React.HTMLAttributes<HTMLOListElement> {
  value: number;
}

function Stepper({ value, className, ...props }: StepperProps) {
  return (
    <StepperContext.Provider value={{ activeStep: value }}>
      <ol
        data-slot="stepper"
        className={cn("flex w-full gap-2", className)}
        {...props}
      />
    </StepperContext.Provider>
  );
}

// StepperItem
interface StepperItemProps extends React.LiHTMLAttributes<HTMLLIElement> {
  step: number;
  completed?: boolean;
  loading?: boolean;
}

function StepperItem({
  step,
  completed = false,
  loading = false,
  className,
  children,
  ...props
}: StepperItemProps) {
  const { activeStep } = useStepper();

  const state: StepState =
    completed || step < activeStep
      ? "completed"
      : activeStep === step
        ? "active"
        : "inactive";

  const isLoading = loading && step === activeStep;

  return (
    <StepItemContext.Provider value={{ step, state, isLoading }}>
      <li
        data-slot="stepper-item"
        data-state={state}
        aria-current={step === activeStep ? "step" : undefined}
        className={cn(
          "group/step flex flex-1 flex-col items-start gap-2",
          className,
        )}
        {...(isLoading ? { "data-loading": true } : {})}
        {...props}
      >
        {children}
      </li>
    </StepItemContext.Provider>
  );
}

// StepperIndicator: barra di avanzamento dello step
function StepperIndicator({
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) {
  const { state } = useStepItem();

  return (
    <span
      aria-hidden="true"
      data-slot="stepper-indicator"
      data-state={state}
      className={cn(
        "h-0.5 w-full rounded-full bg-gray-300 data-[state=active]:bg-pagopa-primary data-[state=completed]:bg-pagopa-primary",
        className,
      )}
      {...props}
    />
  );
}

// StepperTitle: numero (o spinner se in caricamento) + etichetta
function StepperTitle({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) {
  const { step, isLoading } = useStepItem();

  return (
    <span
      data-slot="stepper-title"
      className={cn(
        "flex items-center gap-2 text-sm text-muted-foreground group-data-[state=active]/step:font-medium group-data-[state=active]/step:text-pagopa-primary group-data-[state=completed]/step:text-foreground",
        className,
      )}
      {...props}
    >
      {isLoading ? (
        <LoaderCircleIcon
          className="size-3.5 animate-spin"
          aria-hidden="true"
        />
      ) : (
        <span>{step}</span>
      )}
      <span>{children}</span>
    </span>
  );
}

export { Stepper, StepperIndicator, StepperItem, StepperTitle };
