import {
  Brain,
  CreditCard,
  Landmark,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

export type InsightSeverity = "info" | "watch" | "alert";

function severityBadge(severity: InsightSeverity) {
  switch (severity) {
    case "alert":
      return (
        <Badge variant="destructive" className="rounded-lg font-normal">
          Priority
        </Badge>
      );
    case "watch":
      return (
        <Badge
          variant="outline"
          className="rounded-lg border-amber-500/45 font-normal text-amber-800 dark:text-amber-400"
        >
          Watch
        </Badge>
      );
    case "info":
      return (
        <Badge
          variant="secondary"
          className="rounded-lg border border-border/50 bg-chart-1/10 font-normal text-primary"
        >
          Insight
        </Badge>
      );
    default: {
      const _exhaustive: never = severity;
      return _exhaustive;
    }
  }
}

function categoryVisual(categoryLabel: string): { icon: LucideIcon; bar: string; glow: string } {
  const t = categoryLabel.toLowerCase();
  if (t.includes("cash") || t.includes("flow")) {
    return {
      icon: Wallet,
      bar: "bg-chart-1",
      glow: "from-chart-1/20 via-transparent to-transparent",
    };
  }
  if (t.includes("debt") || t.includes("payoff")) {
    return {
      icon: Landmark,
      bar: "bg-chart-2",
      glow: "from-chart-2/20 via-transparent to-transparent",
    };
  }
  if (t.includes("util") || t.includes("credit")) {
    return {
      icon: CreditCard,
      bar: "bg-chart-3",
      glow: "from-chart-3/20 via-transparent to-transparent",
    };
  }
  return {
    icon: Brain,
    bar: "bg-primary",
    glow: "from-primary/15 via-transparent to-transparent",
  };
}

export function categoryLabelFromInsightType(insightType: string): string {
  const t = insightType.toLowerCase();
  if (t.includes("cash") || t.includes("flow")) return "Cash flow";
  if (t.includes("debt") || t.includes("payoff")) return "Debt optimization";
  if (t.includes("util") || t.includes("credit")) return "Utilization watch";
  return insightType.replace(/_/g, " ");
}

export function AdvisorInsightCard({
  categoryLabel,
  title,
  body,
  severity,
  footer,
}: {
  categoryLabel: string;
  title: string;
  body: string;
  severity: InsightSeverity;
  footer: React.ReactNode;
}) {
  const { icon: Icon, bar, glow } = categoryVisual(categoryLabel);

  return (
    <li className="border-border/50 group relative overflow-hidden rounded-2xl border bg-card shadow-sm ring-1 ring-border/40 transition-[box-shadow,ring-color] duration-200 hover:shadow-md hover:ring-primary/20">
      <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${glow} opacity-90`} aria-hidden />
      <div className={`absolute left-0 top-0 h-full w-1 rounded-l-2xl ${bar}`} aria-hidden />
      <div className="relative p-5 pl-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex gap-3">
            <span className="bg-muted/80 text-foreground flex size-11 shrink-0 items-center justify-center rounded-2xl ring-1 ring-border/50 transition-colors group-hover:bg-muted">
              <Icon className="size-5" strokeWidth={1.65} aria-hidden />
            </span>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-primary text-[11px] font-bold uppercase tracking-[0.14em]">{categoryLabel}</span>
                {severityBadge(severity)}
              </div>
              <p className="text-foreground pt-0.5 text-base font-semibold leading-snug">{title}</p>
            </div>
          </div>
        </div>
        <p className="text-muted-foreground mt-3 text-sm leading-relaxed">{body}</p>
        <div className="text-muted-foreground mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/40 pt-3 text-[11px]">
          {footer}
        </div>
      </div>
    </li>
  );
}
