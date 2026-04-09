import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/format";

export function CashFlowKpiCard({
  inflow,
  outflow,
}: {
  inflow: number;
  outflow: number;
}) {
  const net = inflow - outflow;
  const sentiment = net >= 0 ? "positive" : "negative";

  return (
    <div className={cn("cw-card-hover group relative flex flex-col p-6")}>
      <div className="text-muted-foreground flex items-start justify-between gap-3">
        <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.1em]">Monthly cash flow</span>
        <span className="flex gap-1">
          <span className="bg-chart-1/15 text-chart-1 flex size-10 items-center justify-center rounded-2xl dark:text-primary">
            <ArrowDownLeft className="size-4" strokeWidth={1.75} aria-hidden />
          </span>
          <span className="bg-chart-3/15 text-chart-3 flex size-10 items-center justify-center rounded-2xl">
            <ArrowUpRight className="size-4" strokeWidth={1.75} aria-hidden />
          </span>
        </span>
      </div>
      <p
        className={cn(
          "mt-4 font-sans text-2xl font-bold tracking-tight tabular-nums md:text-[1.85rem]",
          sentiment === "positive"
            ? "text-emerald-600 dark:text-chart-1"
            : "text-rose-600 dark:text-chart-3"
        )}
      >
        {formatMoney(net, { signDisplay: "always" })}
      </p>
      <p className="text-muted-foreground mt-2 font-sans text-xs tabular-nums md:text-[13px]">
        <span className="text-emerald-600/95 dark:text-chart-1/95">{formatMoney(inflow)} in</span>
        <span className="text-border mx-1.5">·</span>
        <span className="text-rose-600/95 dark:text-chart-3/95">{formatMoney(outflow)} out</span>
      </p>
      <p className="text-muted-foreground mt-2 text-xs leading-relaxed">This calendar month · from linked activity</p>
    </div>
  );
}
