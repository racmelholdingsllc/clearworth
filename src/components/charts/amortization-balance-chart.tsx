"use client";

import { useId } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { formatMoney } from "@/lib/format";

const chartConfig = {
  balance: { label: "Remaining balance", color: "var(--color-chart-3)" },
} satisfies ChartConfig;

export function AmortizationBalanceChart({
  schedule,
}: {
  schedule: { month: number; balanceAfterCents: number }[];
}) {
  const gid = useId().replace(/:/g, "");
  const data = schedule.map((row) => ({
    mo: row.month,
    balance: row.balanceAfterCents / 100,
  }));

  if (data.length === 0) {
    return null;
  }

  return (
    <ChartContainer config={chartConfig} className="aspect-auto h-[200px] w-full">
      <AreaChart data={data} margin={{ left: 0, right: 8, top: 8, bottom: 0 }} accessibilityLayer>
        <CartesianGrid vertical={false} strokeDasharray="3 6" className="stroke-border/20" />
        <XAxis dataKey="mo" tickLine={false} axisLine={false} tickMargin={8} tick={{ fontSize: 10 }} />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={64}
          tick={{ fontSize: 10 }}
          tickFormatter={(v) => formatMoney(Math.round(Number(v) * 100))}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              labelFormatter={(label) => `Month ${label}`}
              formatter={(value) => (
                <span className="font-semibold tabular-nums">
                  {formatMoney(Math.round(Number(value) * 100))}
                </span>
              )}
            />
          }
        />
        <defs>
          <linearGradient id={`amortFill-${gid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-chart-3)" stopOpacity={0.35} />
            <stop offset="100%" stopColor="var(--color-chart-3)" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <Area
          type="monotone"
          dataKey="balance"
          stroke="var(--color-chart-3)"
          strokeWidth={2}
          fill={`url(#amortFill-${gid})`}
          dot={false}
        />
      </AreaChart>
    </ChartContainer>
  );
}
