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

const SLICE_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
] as const;

const chartConfig = { balance: { label: "Balance" } } satisfies ChartConfig;

export function AccountAllocationDonut({
  accounts,
}: {
  accounts: { name: string; balance_cents: number }[];
}) {
  const data = useMemo(() => {
    return accounts
      .filter((a) => a.balance_cents > 0)
      .map((a) => ({
        name: a.name.length > 20 ? `${a.name.slice(0, 18)}…` : a.name,
        value: a.balance_cents / 100,
        fullName: a.name,
      }));
  }, [accounts]);

  const totalCents = useMemo(
    () => accounts.reduce((s, a) => s + Math.max(0, a.balance_cents), 0),
    [accounts]
  );

  if (data.length === 0) {
    return (
      <p className="text-muted-foreground py-10 text-center text-sm">Positive balances appear in the allocation ring.</p>
    );
  }

  return (
    <div className="relative mx-auto w-full max-w-[260px]">
      <ChartContainer config={chartConfig} className="mx-auto aspect-square h-[200px] w-full max-w-[200px]">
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
            innerRadius="58%"
            outerRadius="85%"
            paddingAngle={2}
            stroke="var(--color-card)"
            strokeWidth={2}
          >
            {data.map((_, i) => (
              <Cell key={`a-${i}`} fill={SLICE_COLORS[i % SLICE_COLORS.length]} className="outline-none" />
            ))}
          </Pie>
        </PieChart>
      </ChartContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <p className="text-muted-foreground text-[10px] font-semibold uppercase tracking-widest">Assets</p>
        <p className="text-foreground mt-0.5 text-lg font-bold tabular-nums">{formatMoney(totalCents)}</p>
      </div>
    </div>
  );
}
