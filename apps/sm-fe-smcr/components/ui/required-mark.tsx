import { cn } from "@/lib/utils";

function RequiredMark({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      aria-hidden="true"
      data-slot="required-mark"
      className={cn("text-destructive", className)}
      {...props}
    >
      *
    </span>
  );
}

function RequiredFieldsNote({
  className,
  ...props
}: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="required-fields-note"
      className={cn("text-muted-foreground text-xs", className)}
      {...props}
    >
      I campi contrassegnati con <RequiredMark />
      <span className="sr-only">asterisco</span> sono obbligatori.
    </p>
  );
}

export { RequiredFieldsNote, RequiredMark };
