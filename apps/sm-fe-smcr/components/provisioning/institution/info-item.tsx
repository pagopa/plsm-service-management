"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  InstitutionStoreValues,
  useInstitutionStore,
} from "@/lib/store/institution.store";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CheckIcon, CopyIcon } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const EMPTY_FIELD_PLACEHOLDER = "—";
const NON_VALUES = new Set(["non presente", EMPTY_FIELD_PLACEHOLDER]);

export function editableFieldValue(value?: string | null) {
  if (value == null) return "";
  if (NON_VALUES.has(value.trim().toLowerCase())) return "";
  return value;
}

function displayedFieldValue(value?: string | null) {
  return editableFieldValue(value) || EMPTY_FIELD_PLACEHOLDER;
}

type Props = {
  name: string;
  label: string;
  value?: string;
  valueClassName?: string;
  isEditable?: boolean;
  isEditing?: boolean;
  error?: string;
  isCopyable?: boolean;
  options?: ReadonlyArray<string>;
  icon?: React.ReactNode;
} & React.ComponentProps<"div">;

export default function InfoItem({
  name,
  label,
  value,
  valueClassName,
  isEditable = false,
  isEditing = false,
  error,
  className,
  children,
  isCopyable = false,
  options,
  icon,
  ...props
}: Props) {
  const id = useId();
  const errorId = `${id}-error`;
  const showInput = isEditable && isEditing;

  return (
    <div className={cn("flex flex-col gap-1", className)} {...props}>
      <Label
        htmlFor={id}
        className={cn(
          "text-muted-foreground text-xs flex flex-row items-center",
          showInput && error && "text-destructive",
        )}
      >
        {label}
        {icon}
      </Label>

      {children ||
        (showInput ? (
          <InfoItemInput
            id={id}
            name={name}
            options={options}
            error={error}
            errorId={errorId}
          />
        ) : (
          <InfoItemValue
            value={value}
            valueClassName={valueClassName}
            isCopyable={isCopyable}
          />
        ))}

      {showInput && error && (
        <p id={errorId} role="alert" className="text-destructive text-xs">
          {error}
        </p>
      )}
    </div>
  );
}

function InfoItemInput({
  id,
  name,
  options,
  error,
  errorId,
}: {
  id: string;
  name: string;
  options?: ReadonlyArray<string>;
  error?: string;
  errorId: string;
}) {
  const updateValue = useInstitutionStore((state) => state.updateValue);
  const storedValue = useInstitutionStore(
    (state) => state.values[name as InstitutionStoreValues] ?? "",
  );
  const invalidProps = error
    ? { "aria-invalid": true, "aria-describedby": errorId }
    : {};

  if (options) {
    const availableOptions = options.includes(storedValue)
      ? options
      : [...options, storedValue].filter(Boolean);

    return (
      <Select
        value={storedValue}
        onValueChange={(newValue) => updateValue(name, newValue)}
      >
        <SelectTrigger
          id={id}
          className="h-9 w-full bg-white"
          {...invalidProps}
        >
          <SelectValue placeholder="Seleziona" />
        </SelectTrigger>

        <SelectContent>
          {availableOptions.map((option) => (
            <SelectItem key={option} value={option}>
              {option}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  return (
    <Input
      id={id}
      name={name}
      value={storedValue}
      className="h-9 bg-white"
      placeholder={EMPTY_FIELD_PLACEHOLDER}
      onChange={(event) => updateValue(name, event.target.value)}
      {...invalidProps}
    />
  );
}

function InfoItemValue({
  value,
  valueClassName,
  isCopyable = false,
}: {
  value?: string;
  valueClassName?: string;
  isCopyable?: boolean;
}) {
  const [isCopyConfirmed, setIsCopyConfirmed] = useState(false);
  const displayValue = editableFieldValue(value);

  useEffect(() => {
    if (!isCopyConfirmed) return;

    const timeout = setTimeout(() => setIsCopyConfirmed(false), 2000);
    return () => clearTimeout(timeout);
  }, [isCopyConfirmed]);

  return (
    <div className={cn("inline-flex items-center gap-2 group min-h-9 h-fit")}>
      <span
        className={cn(
          "w-full",
          displayValue ? valueClassName : "text-muted-foreground",
        )}
      >
        {displayedFieldValue(displayValue)}
      </span>

      {isCopyable && !isCopyConfirmed && (
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          type="button"
          onClick={() => {
            navigator.clipboard.writeText(displayValue);
            setIsCopyConfirmed(true);
            toast.success("Copiato negli appunti");
          }}
        >
          <CopyIcon className="size-3.5 opacity-60" />
        </Button>
      )}

      {isCopyConfirmed && (
        <Button variant="ghost" size="icon" className="size-8" type="button">
          <CheckIcon className="size-3.5 opacity-60" />
        </Button>
      )}
    </div>
  );
}
