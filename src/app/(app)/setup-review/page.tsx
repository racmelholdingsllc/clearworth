import Link from "next/link";
import {
  Activity,
  Brain,
  CalendarClock,
  CreditCard,
  Landmark,
  TrendingUp,
} from "lucide-react";
import { AppPageShell } from "@/components/layout/app-page-shell";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const sections = [
  {
    title: "Financial accounts",
    body: "Checking, savings, credit cards (tracking), and Roth IRA. Update institutions and balances; credit card principal lives in Liabilities.",
    href: "/accounts",
    icon: Landmark,
    cta: "Review accounts",
  },
  {
    title: "Liabilities",
    body: "Mortgage, auto loans, student loans, installments, and revolving cards with lender, APR, minimums, and linked card accounts.",
    href: "/liabilities",
    icon: CreditCard,
    cta: "Review liabilities",
  },
  {
    title: "Assets & equity",
    body: "Home and vehicles use separate estimated values from loan balances — equity is computed in Worth Tracker, not netted inside debts.",
    href: "/worth",
    icon: TrendingUp,
    cta: "Review worth & assets",
  },
  {
    title: "Cash Flow",
    body: "Alternating paychecks, bonus, mortgage, auto, transfers to sinking funds — all editable recurring rules.",
    href: "/cash-flow",
    icon: CalendarClock,
    cta: "Review cash flow",
  },
  {
    title: "Activity",
    body: "A few sample transactions on your spending account — replace with your own import or manual entries.",
    href: "/activity",
    icon: Activity,
    cta: "Review activity",
  },
  {
    title: "Advisor",
    body: "Starter insights reference this structure; refresh after you confirm numbers for updated deterministic signals.",
    href: "/advisor",
    icon: Brain,
    cta: "Open Advisor",
  },
] as const;

export default function SetupReviewPage() {
  return (
    <AppPageShell maxWidth="wide">
      <PageHeader
        eyebrow="First-run"
        title="Starter setup review"
        description="Walk each area below and align balances, APRs, and valuations with your real statements. Nothing here is treated as permanent truth until you confirm it."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.href} className="border-border/60 shadow-none ring-1 ring-border/45">
              <CardHeader className="pb-2">
                <div className="flex items-start gap-3">
                  <span className="bg-primary/12 text-primary flex size-10 shrink-0 items-center justify-center rounded-2xl">
                    <Icon className="size-5" strokeWidth={1.5} aria-hidden />
                  </span>
                  <div>
                    <CardTitle className="text-base">{s.title}</CardTitle>
                    <CardDescription className="text-[13px] leading-relaxed">{s.body}</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                <Button variant="secondary" size="sm" className="w-full gap-1 rounded-xl" asChild>
                  <Link href={s.href}>
                    {s.cta}
                  </Link>
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </AppPageShell>
  );
}
