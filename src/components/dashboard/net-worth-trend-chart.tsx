"use client";

import { useId } from "react";
import { Area, AreaChart, CartesianGrid, Line, XAxis, YAxis } from "recharts";
import { Sparkles } from "lucide-react";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { formatMoney } from "@/lib/format";

const chartConfig = {
  netWorth: {
    label: "Net worth",
    color: "var(--color-chart-1)",
  },
} satisfies ChartConfig;

export function NetWorthTrendChart({
  data,
}: {
  data: { month: string; netWorthCents: number }[];
}) {
  const gid = useId().replace(/:/g, "");
  const lastIndex = data.length - 1;

  if (data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border border-dashed border-border/50 bg-muted/20 px-6 py-16 text-center">
        <div className="bg-chart-1/15 text-chart-1 flex size-14 items-center justify-center rounded-2xl dark:text-primary">
          <Sparkles className="size-7" strokeWidth={1.5} aria-hidden />
        </div>
        <div className="max-w-sm space-y-2">
          <p className="text-foreground text-sm font-medium">No history yet</p>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Capture month-end net worth in <span className="text-foreground font-medium">Worth Tracker</span> or load
            demo data. Your trajectory chart will appear here.
          </p>
        </div>
      </div>
    );
  }

  return (
    <ChartContainer config={chartConfig} className="aspect-auto h-[300px] w-full md:h-[340px]">
      <AreaChart
        data={data}
        margin={{ left: 4, right: 16, top: 16, bottom: 8 }}
        accessibilityLayer
      >
        <CartesianGrid vertical={false} strokeDasharray="3 8" className="stroke-border/20" />
        <XAxis
          dataKey="month"
          tickLine={false}
          axisLine={false}
          tickMargin={12}
          tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
          tickFormatter={(v) => {
            const d = new Date(v);
            return d.toLocaleDateString(undefined, { month: "short", year: "2-digit" });
          }}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={78}
          tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
          tickFormatter={(v) => formatMoney(Math.round(Number(v)))}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              className="rounded-xl border-border/60 bg-card/95 shadow-2xl backdrop-blur-sm"
              labelFormatter={(_, payload) => {
                const row = payload?.[0]?.payload as { month?: string } | undefined;
                if (!row?.month) return "";
                return new Date(row.month).toLocaleDateString(undefined, {
                  month: "long",
                  year: "numeric",
                });
              }}
              formatter={(value) => (
                <span className="text-foreground text-sm font-semibold tabular-nums">
                  {formatMoney(Math.round(Number(value)))}
                </span>
              )}
            />
          }
        />
        <defs>
          <linearGradient id={`nwFill-${gid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-chart-1)" stopOpacity={0.42} />
            <stop offset="55%" stopColor="var(--color-chart-2)" stopOpacity={0.12} />
            <stop offset="100%" stopColor="var(--color-chart-1)" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <Area
          dataKey="netWorthCents"
          type="monotone"
          fill={`url(#nwFill-${gid})`}
          stroke="transparent"
          strokeWidth={0}
          isAnimationActive={false}
        />
        <Line
          dataKey="netWorthCents"
          type="monotone"
          stroke="var(--color-chart-1)"
          strokeWidth={2.5}
          dot={(props) => {
            const { cx, cy, index } = props;
            if (index !== lastIndex || cx == null || cy == null) {
              return null;
            }
            return (
              <circle
                key="last"
                cx={cx}
                cy={cy}
                r={7}
                fill="var(--color-chart-1)"
                stroke="var(--color-card)"
                strokeWidth={2.5}
                className="drop-shadow-[0_0_10px_oklch(0.8_0.12_168/0.45)]"
              />
            );
          }}
          activeDot={{ r: 5, fill: "var(--color-chart-1)", stroke: "var(--color-card)", strokeWidth: 2 }}
          isAnimationActive={false}
        />
      </AreaChart>
    </ChartContainer>
  );
}
