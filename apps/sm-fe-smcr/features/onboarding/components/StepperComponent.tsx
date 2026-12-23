import {
  Stepper,
  StepperIndicator,
  StepperItem,
  StepperTitle,
} from "@/components/ui/stepper";
import { useFormContext } from "../context/FormContext";
import { onboardingStepLabels } from "../utils/constants";

export default function StepperComponent() {
  const { currentStep, steps } = useFormContext();
  return (
    <div className="mx-auto max-w-xl my-8">
      <Stepper value={currentStep} aria-label="Passaggi dell'onboarding">
        {steps.map((step) => (
          <StepperItem key={step} step={step}>
            <StepperIndicator />
            <StepperTitle>{onboardingStepLabels[step]}</StepperTitle>
          </StepperItem>
        ))}
      </Stepper>
    </div>
  );
}
