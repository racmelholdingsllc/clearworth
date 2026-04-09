import Link from "next/link";
import { ArrowRight, CalendarClock, CreditCard, Landmark, Sparkles, TrendingUp } from "lucide-react";
import { SeedDemoButton } from "@/components/dashboard/seed-demo-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const steps = [
  {
    step: "01",
    title: "Link accounts",
    body: "Add checking, savings, and investment buckets. Balances power net worth and cash-flow views.",
    href: "/accounts",
    cta: "Open Accounts",
    icon: Landmark,
    accent: "from-chart-1/25 to-chart-1/5 text-chart-1 dark:text-primary",
  },
  {
    step: "02",
    title: "Record liabilities",
    body: "Credit cards, loans, and mortgages with APR + minimums unlock payoff order and amortization.",
    href: "/liabilities",
    cta: "Open Liabilities",
    icon: CreditCard,
    accent: "from-chart-3/25 to-chart-3/5 text-chart-3",
  },
  {
    step: "03",
    title: "Track worth over time",
    body: "Month-end snapshots build your trajectory chart and long-term context for the advisor.",
    href: "/worth",
    cta: "Worth Tracker",
    icon: TrendingUp,
    accent: "from-chart-2/25 to-chart-2/5 text-chart-2",
  },
  {
    step: "04",
    title: "Schedule cash flow",
    body: "Recurring income (with paycheck splits), bills linked to debts, and transfers power forecasts and Advisor.",
    href: "/cash-flow",
    cta: "Cash Flow",
    icon: CalendarClock,
    accent: "from-chart-2/20 to-primary/15 text-primary",
  },
] as const;

export function DashboardOnboarding() {
  return (
    <div className="space-y-8">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {steps.map((s) => {
          const Icon = s.icon;
          return (
            <Card
              key={s.step}
              className="border-border/60 bg-card/80 overflow-hidden shadow-none ring-1 ring-border/50 transition-colors hover:ring-primary/25"
            >
              <CardHeader className="pb-3">
                <div
                  className={`mb-4 flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br ${s.accent}`}
                >
                  <Icon className="size-6" strokeWidth={1.5} aria-hidden />
                </div>
                <p className="text-muted-foreground text-[11px] font-bold uppercase tracking-[0.2em]">{s.step}</p>
                <CardTitle className="font-heading text-lg">{s.title}</CardTitle>
                <CardDescription className="text-[13px] leading-relaxed">{s.body}</CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                <Button variant="secondary" size="sm" className="w-full gap-1 rounded-xl" asChild>
                  <Link href={s.href}>
                    {s.cta}
                    <ArrowRight className="size-3.5 opacity-80" aria-hidden />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="border-primary/25 from-primary/8 via-card to-chart-2/10 overflow-hidden border-dashed bg-gradient-to-br shadow-none ring-1 ring-primary/20">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-4">
            <div className="bg-primary/15 text-primary flex size-12 shrink-0 items-center justify-center rounded-2xl">
              <Sparkles className="size-6" strokeWidth={1.5} aria-hidden />
            </div>
            <div>
              <CardTitle className="font-heading text-lg">Explore with demo data</CardTitle>
              <CardDescription className="mt-1 max-w-xl text-[13px] leading-relaxed">
                Load a full sample portfolio — accounts, debts, twelve months of net worth history, activity, Cash
                Flow rules with splits, and advisor-ready signals. Remove anytime by clearing rows or starting
                fresh.
              </CardDescription>
            </div>
          </div>
          <SeedDemoButton />
        </CardHeader>
      </Card>
    </div>
  );
}
