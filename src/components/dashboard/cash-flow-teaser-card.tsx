import Link from "next/link";
import { CalendarClock, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function CashFlowTeaserCard({ ruleCount }: { ruleCount: number }) {
  return (
    <Card className="border-border/60 bg-card/80 shadow-none ring-1 ring-border/50">
      <CardHeader className="pb-2">
        <div className="flex items-start gap-3">
          <span className="bg-chart-2/15 text-chart-2 flex size-10 shrink-0 items-center justify-center rounded-2xl">
            <CalendarClock className="size-5" strokeWidth={1.6} aria-hidden />
          </span>
          <div>
            <CardTitle className="font-heading text-base">Cash Flow</CardTitle>
            <CardDescription className="text-[13px] leading-relaxed">
              {ruleCount === 0
                ? "Model recurring income (with splits), bills tied to debts, and transfers — then see 7 / 14 day and month-end balances."
                : `${ruleCount} active rule${ruleCount === 1 ? "" : "s"} · forecasts roll into Advisor insights.`}
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <Button variant="secondary" size="sm" className="w-full gap-1 rounded-xl" asChild>
          <Link href="/cash-flow">
            Open Cash Flow
            <ArrowRight className="size-3.5 opacity-80" aria-hidden />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
