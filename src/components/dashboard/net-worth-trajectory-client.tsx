"use client";

import { useMemo, useState } from "react";
import { LineChart } from "lucide-react";
import { NetWorthTrendChart } from "@/components/dashboard/net-worth-trend-chart";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type ChartPoint = { month: string; netWorthCents: number };

const RANGES = [
  { id: "3m" as const, label: "3M" },
  { id: "6m" as const, label: "6M" },
  { id: "12m" as const, label: "12M" },
  { id: "all" as const, label: "All" },
];

function filterByRange(data: ChartPoint[], range: (typeof RANGES)[number]["id"]): ChartPoint[] {
  if (range === "all" || data.length === 0) return data;
  const monthsBack = range === "3m" ? 3 : range === "6m" ? 6 : 12;
  const cutoff = new Date();
  cutoff.setUTCDate(1);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - monthsBack);
  const cutoffStr = cutoff.toISOString().slice(0, 10);
  return data.filter((d) => d.month >= cutoffStr);
}

export function NetWorthTrajectoryClient({
  data,
  trendLabel,
}: {
  data: ChartPoint[];
  trendLabel: string | null;
}) {
  const [range, setRange] = useState<(typeof RANGES)[number]["id"]>("12m");

  const filtered = useMemo(() => filterByRange(data, range), [data, range]);

  return (
    <Card className="overflow-hidden rounded-2xl shadow-sm">
      <CardHeader className="space-y-4 border-b border-border/40 bg-muted/20 px-6 pb-5 pt-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex gap-4">
            <div className="bg-primary/12 text-primary mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-xl">
              <LineChart className="size-5" strokeWidth={1.75} aria-hidden />
            </div>
            <div>
              <CardTitle className="font-heading text-lg font-semibold tracking-tight md:text-xl">
                Net worth trajectory
              </CardTitle>
              <CardDescription className="mt-1.5 max-w-xl text-[13px] leading-relaxed">
                How your financial position is changing over time. Based on Worth Tracker snapshots.
              </CardDescription>
            </div>
          </div>
          <div className="flex flex-col items-stretch gap-2 sm:items-end">
            {trendLabel ? (
              <span className="text-foreground bg-background/80 inline-flex rounded-lg border border-border/60 px-3 py-1.5 text-xs font-medium tabular-nums shadow-sm">
                {trendLabel}
              </span>
            ) : null}
            <div className="bg-muted/60 flex rounded-xl p-1">
              {RANGES.map((r) => (
                <Button
                  key={r.id}
                  type="button"
                  variant="ghost"
                  size="sm"
                  className={cn(
                    "h-8 rounded-lg px-3 text-xs font-medium",
                    range === r.id
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                  onClick={() => setRange(r.id)}
                >
                  {r.label}
                </Button>
              ))}
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-4 pb-6 pt-5 sm:px-6">
        <NetWorthTrendChart data={filtered} />
      </CardContent>
    </Card>
  );
}
