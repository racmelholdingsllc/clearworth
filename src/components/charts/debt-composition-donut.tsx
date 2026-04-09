"use client";

import { useMemo } from "react";
import { Cell, Pie, PieChart } from "recharts";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { formatMoney } from "@/lib/format";
import type { Debt } from "@/types/database";

const SLICE_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
] as const;

const chartConfig = {
  balance: { label: "Balance" },
} satisfies ChartConfig;

export function DebtCompositionDonut({ debts }: { debts: Debt[] }) {
  const data = useMemo(() => {
    return debts
      .filter((d) => d.balance_cents > 0)
      .map((d) => ({
        name: d.name.length > 22 ? `${d.name.slice(0, 20)}…` : d.name,
        value: d.balance_cents / 100,
        fullName: d.name,
      }));
  }, [debts]);

  const totalCents = useMemo(
    () => debts.reduce((s, d) => s + Math.max(0, d.balance_cents), 0),
    [debts]
  );

  if (data.length === 0) {
    return null;
  }

  return (
    <div className="relative mx-auto w-full max-w-[280px]">
      <ChartContainer config={chartConfig} className="mx-auto aspect-square h-[220px] w-full max-w-[220px]">
        <PieChart margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
          <ChartTooltip
            content={
              <ChartTooltipContent
                hideLabel
                formatter={(value, _n, item) => (
                  <div className="flex flex-col gap-0.5">
                    <span className="text-muted-foreground text-xs">
                      {(item?.payload as { fullName?: string } | undefined)?.fullName}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {formatMoney(Math.round(Number(value) * 100))}
                    </span>
                  </div>
                )}
              />
            }
          />
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius="62%"
            outerRadius="88%"
            paddingAngle={2}
            stroke="var(--color-card)"
            strokeWidth={2}
          >
            {data.map((_, i) => (
              <Cell
                key={`slice-${i}`}
                fill={SLICE_COLORS[i % SLICE_COLORS.length]}
                className="outline-none transition-opacity hover:opacity-90"
              />
            ))}
          </Pie>
        </PieChart>
      </ChartContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-1">
        <p className="text-muted-foreground text-[10px] font-semibold uppercase tracking-widest">Total debt</p>
        <p className="text-foreground mt-0.5 text-xl font-bold tabular-nums tracking-tight">
          {formatMoney(totalCents)}
        </p>
        <p className="text-muted-foreground mt-1 text-[11px]">{data.length} balance{data.length === 1 ? "" : "s"}</p>
      </div>
    </div>
  );
}
