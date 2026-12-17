import {
  CheckCircle2Icon,
  TriangleAlertIcon,
  XCircleIcon,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

const noticeTones: Record<
  "success" | "warning" | "error",
  { icon: LucideIcon; border: string; iconColor: string }
> = {
  success: {
    icon: CheckCircle2Icon,
    border: "border-l-green-600",
    iconColor: "text-green-600",
  },
  warning: {
    icon: TriangleAlertIcon,
    border: "border-l-amber-500",
    iconColor: "text-amber-600",
  },
  error: {
    icon: XCircleIcon,
    border: "border-l-red-600",
    iconColor: "text-red-600",
  },
};

export function Notice({
  tone,
  children,
}: {
  tone: keyof typeof noticeTones;
  children: ReactNode;
}) {
  const { icon: Icon, border, iconColor } = noticeTones[tone];

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-3 rounded-md border border-l-4 px-4 py-3",
        border,
      )}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", iconColor)} />
      <div className="flex min-w-0 flex-1 flex-col gap-2 text-sm">
        {children}
      </div>
    </div>
  );
}
