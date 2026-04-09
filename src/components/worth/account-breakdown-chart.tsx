"use client";

import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { formatMoney } from "@/lib/format";

const chartConfig = {
  balance: {
    label: "Balance",
    color: "var(--color-chart-2)",
  },
} satisfies ChartConfig;

export function AccountBreakdownChart({
  data,
}: {
  data: { name: string; balanceCents: number }[];
}) {
  if (data.length === 0) {
    return (
      <p className="text-muted-foreground py-12 text-center text-sm">
        Add accounts to visualize allocation.
      </p>
    );
  }

  const chartData = data.map((d) => ({
    name: d.name.length > 18 ? `${d.name.slice(0, 16)}…` : d.name,
    balance: d.balanceCents / 100,
  }));

  return (
    <ChartContainer
      config={chartConfig}
      className="aspect-auto h-[320px] w-full rounded-2xl bg-muted/15 p-2 ring-1 ring-border/40"
    >
      <BarChart
        data={chartData}
        layout="vertical"
        margin={{ left: 8, right: 16, top: 8, bottom: 0 }}
        accessibilityLayer
      >
        <CartesianGrid horizontal={false} strokeDasharray="3 6" className="stroke-border/25" />
        <XAxis
          type="number"
          tickLine={false}
          axisLine={false}
          tickFormatter={(v) => formatMoney(Math.round(Number(v) * 100))}
        />
        <YAxis
          dataKey="name"
          type="category"
          width={100}
          tickLine={false}
          axisLine={false}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(value) => (
                <span className="font-medium tabular-nums">
                  {formatMoney(Math.round(Number(value) * 100))}
                </span>
              )}
            />
          }
        />
        <Bar dataKey="balance" radius={[0, 14, 14, 0]}>
          {chartData.map((_, i) => (
            <Cell
              key={`cell-${i}`}
              fill={["var(--color-chart-1)", "var(--color-chart-2)", "var(--color-chart-3)"][i % 3]}
            />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
