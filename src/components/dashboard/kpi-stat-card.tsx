import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Sentiment = "positive" | "negative" | "neutral";

export function KpiStatCard({
  label,
  value,
  context,
  icon: Icon,
  sentiment = "neutral",
  className,
}: {
  label: string;
  value: string;
  context?: string;
  icon: LucideIcon;
  sentiment?: Sentiment;
  className?: string;
}) {
  const valueTone =
    sentiment === "positive"
      ? "text-emerald-600 dark:text-chart-1"
      : sentiment === "negative"
        ? "text-rose-600 dark:text-chart-3"
        : "text-foreground";

  return (
    <div className={cn("cw-card-hover group relative flex flex-col p-6", className)}>
      <div className="text-muted-foreground flex items-start justify-between gap-3">
        <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.1em]">{label}</span>
        <span className="bg-chart-1/12 text-chart-1 group-hover:bg-chart-1/20 flex size-10 shrink-0 items-center justify-center rounded-2xl transition-colors dark:text-primary">
          <Icon className="size-4" strokeWidth={1.75} aria-hidden />
        </span>
      </div>
      <p className={cn("mt-4 font-sans text-2xl font-bold tracking-tight tabular-nums md:text-[1.85rem]", valueTone)}>
        {value}
      </p>
      {context ? (
        <p className="text-muted-foreground mt-2 text-xs leading-relaxed md:text-[13px]">{context}</p>
      ) : null}
    </div>
  );
}
