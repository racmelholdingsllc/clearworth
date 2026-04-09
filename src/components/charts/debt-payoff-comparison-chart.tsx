"use client";

import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

const chartConfig = {
  months: { label: "Months to payoff", color: "var(--color-chart-1)" },
} satisfies ChartConfig;

export function DebtPayoffComparisonChart({
  snowMin,
  snowExtra,
  avMin,
  avExtra,
  hasDebts = false,
}: {
  snowMin: number | null;
  snowExtra: number | null;
  avMin: number | null;
  avExtra: number | null;
  /** When true and all bars are zero, show interest-coverage hint instead of empty-state copy. */
  hasDebts?: boolean;
}) {
  const chartData = [
    { label: "Snowball · minimums", months: snowMin ?? 0, key: "s0", fill: "var(--color-chart-4)" },
    { label: "Snowball · +extra", months: snowExtra ?? 0, key: "se", fill: "var(--color-chart-1)" },
    { label: "Avalanche · minimums", months: avMin ?? 0, key: "a0", fill: "var(--color-chart-5)" },
    { label: "Avalanche · +extra", months: avExtra ?? 0, key: "ae", fill: "var(--color-chart-3)" },
  ];

  const hasAny = chartData.some((d) => d.months > 0);
  if (!hasAny) {
    return (
      <p className="text-muted-foreground py-6 text-center text-xs leading-relaxed">
        {hasDebts
          ? "Payments may not cover interest on at least one line — raise minimums or add extra until bars appear."
          : "Add debts with APR and minimums to plot payoff timelines."}
      </p>
    );
  }

  const maxM = Math.max(...chartData.map((d) => d.months), 1);

  return (
    <ChartContainer config={chartConfig} className="aspect-auto h-[200px] w-full">
      <BarChart
        layout="vertical"
        data={chartData}
        margin={{ left: 4, right: 16, top: 8, bottom: 4 }}
        accessibilityLayer
      >
        <CartesianGrid horizontal={false} strokeDasharray="3 6" className="stroke-border/20" />
        <XAxis type="number" domain={[0, maxM * 1.08]} hide tickLine axisLine={false} />
        <YAxis
          type="category"
          dataKey="label"
          width={128}
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 10 }}
          interval={0}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              hideLabel
              formatter={(value) => (
                <span className="font-semibold tabular-nums">
                  {Number(value) > 0 ? `${value} months` : "—"}
                </span>
              )}
            />
          }
        />
        <Bar dataKey="months" radius={[0, 10, 10, 0]} maxBarSize={22}>
          {chartData.map((e) => (
            <Cell key={e.key} fill={e.fill} />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
