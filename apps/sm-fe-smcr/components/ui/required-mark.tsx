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

export { RequiredMark };
