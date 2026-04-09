import { Sparkles } from "lucide-react";
import {
  AdvisorInsightCard,
  categoryLabelFromInsightType,
  type InsightSeverity,
} from "@/components/dashboard/advisor-insight-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { AiInsight } from "@/types/database";

const DEMO_INSIGHTS: {
  category: string;
  title: string;
  body: string;
  severity: InsightSeverity;
}[] = [
  {
    category: "Cash flow warning",
    title: "Outflows are edging ahead of inflows",
    body: "Based on this month’s activity, spending is slightly ahead of income. Consider a 2-week freeze on discretionary pulls or re-route one recurring charge.",
    severity: "watch",
  },
  {
    category: "Debt optimization",
    title: "Avalanche may shorten the runway",
    body: "When APRs differ materially, paying the highest-rate balance first usually beats snowball on total interest — especially if you can add even a small monthly accelerator.",
    severity: "info",
  },
  {
    category: "Utilization watch",
    title: "Keep revolving balances in check",
    body: "High utilization on cards can compress your optionality. Even modest paydowns before statement close often help scores and stress-test better.",
    severity: "alert",
  },
];

export function AdvisorInsightsSection({ insights }: { insights: AiInsight[] }) {
  const showDemo = insights.length === 0;

  return (
    <Card className="rounded-2xl shadow-sm transition-shadow duration-200 hover:shadow-md">
      <CardHeader className="space-y-2 border-b border-border/40 bg-muted/15 pb-4">
        <div className="flex items-start gap-3">
          <span className="bg-primary/12 text-primary mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-2xl ring-1 ring-primary/20">
            <Sparkles className="size-5" strokeWidth={1.75} aria-hidden />
          </span>
          <div>
            <CardTitle className="font-heading text-base font-semibold tracking-tight md:text-lg">
              Advisor insights
            </CardTitle>
            <CardDescription className="mt-1 text-[13px] leading-relaxed">
              Structured readouts from your balances and activity — refresh from the header to regenerate.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 pt-5">
        {showDemo ? (
          <>
            <p className="text-muted-foreground flex items-center gap-2 text-xs font-semibold uppercase tracking-widest">
              <span className="bg-chart-2/20 text-chart-2 rounded-md px-2 py-0.5 text-[10px]">Preview</span>
              Sample patterns — not tied to your data until you refresh
            </p>
            <ul className="space-y-4">
              {DEMO_INSIGHTS.map((d) => (
                <AdvisorInsightCard
                  key={d.title}
                  categoryLabel={d.category}
                  title={d.title}
                  body={d.body}
                  severity={d.severity}
                  footer={
                    <>
                      <span className="text-foreground/80 font-medium">Heuristic template</span>
                      <span>·</span>
                      <span>Run Refresh advisor after you add real data</span>
                    </>
                  }
                />
              ))}
            </ul>
          </>
        ) : (
          <ul className="space-y-4">
            {insights.map((i) => {
              const meta = i.metadata as { severity?: string } | null;
              const sev: InsightSeverity =
                meta?.severity === "alert" || meta?.severity === "watch" || meta?.severity === "info"
                  ? meta.severity
                  : "info";
              const cat = categoryLabelFromInsightType(i.insight_type);
              return (
                <AdvisorInsightCard
                  key={i.id}
                  categoryLabel={cat}
                  title={i.title}
                  body={i.body}
                  severity={sev}
                  footer={
                    <>
                      <span className="tabular-nums">{new Date(i.created_at).toLocaleString()}</span>
                      <span>·</span>
                      <span className="capitalize">{i.insight_type.replace(/_/g, " ")}</span>
                    </>
                  }
                />
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
