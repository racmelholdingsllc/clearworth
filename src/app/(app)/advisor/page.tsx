import { RefreshInsightsButton } from "@/components/dashboard/refresh-insights-button";
import {
  AdvisorInsightCard,
  categoryLabelFromInsightType,
  type InsightSeverity,
} from "@/components/dashboard/advisor-insight-card";
import { AppPageShell } from "@/components/layout/app-page-shell";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

export default async function AdvisorPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: insights } = await supabase
    .from("ai_insights")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(20);

  const list = insights ?? [];

  return (
    <AppPageShell maxWidth="narrow">
      <PageHeader
        eyebrow="Intelligence"
        title="Advisor"
        description="Deterministic insights grounded in your balances and activity — specific numbers, not generic tips. Refresh after you change data."
        actions={<RefreshInsightsButton />}
      />

      <Card className="rounded-2xl shadow-sm">
        <CardHeader className="border-border/40 space-y-1 border-b bg-muted/15">
          <CardTitle className="text-base font-semibold">Insight feed</CardTitle>
          <CardDescription className="text-[13px]">Latest generated rows from your workspace.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-6">
          {list.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-border/70 bg-muted/10 px-4 py-14 text-center">
              <p className="text-foreground text-sm font-medium">No insights yet</p>
              <p className="text-muted-foreground mx-auto mt-2 max-w-sm text-sm leading-relaxed">
                Run <span className="text-foreground font-medium">Refresh advisor</span> to analyze your portfolio and
                cash flow from current data.
              </p>
            </div>
          ) : (
            <ul className="space-y-4">
              {list.map((i) => {
                const meta = i.metadata as { severity?: string } | null;
                const sev: InsightSeverity =
                  meta?.severity === "alert" || meta?.severity === "watch" || meta?.severity === "info"
                    ? meta.severity
                    : "info";
                return (
                  <AdvisorInsightCard
                    key={i.id}
                    categoryLabel={categoryLabelFromInsightType(i.insight_type)}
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
    </AppPageShell>
  );
}
