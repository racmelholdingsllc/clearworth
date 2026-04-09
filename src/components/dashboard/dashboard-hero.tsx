import { Badge } from "@/components/ui/badge";

export function DashboardHero({
  title,
  subtitle,
  summaryLine,
  updatedLabel,
  utility,
  syncBadge,
}: {
  title: string;
  subtitle: string;
  summaryLine: string;
  updatedLabel: string;
  utility: React.ReactNode;
  /** Omit for default “Live data”; pass `null` to hide. */
  syncBadge?: React.ReactNode | null;
}) {
  const badge =
    syncBadge === null ? null : syncBadge === undefined ? (
      <Badge
        variant="secondary"
        className="border-primary/25 bg-primary/12 font-sans font-normal text-primary"
      >
        Live data
      </Badge>
    ) : (
      syncBadge
    );

  return (
    <div className="cw-card relative overflow-hidden px-7 py-9 md:px-10 md:py-10">
      <div
        className="pointer-events-none absolute -right-16 top-0 h-80 w-80 rounded-full bg-chart-1/15 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -bottom-28 -left-20 h-64 w-64 rounded-full bg-chart-2/12 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute right-1/3 top-1/2 h-48 w-48 -translate-y-1/2 rounded-full bg-chart-3/10 blur-3xl"
        aria-hidden
      />
      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-2xl space-y-4">
          <div>
            <h1 className="font-heading text-foreground text-[1.65rem] font-bold tracking-tight text-balance md:text-[1.9rem] md:leading-tight">
              {title}
            </h1>
            <p className="text-muted-foreground mt-2.5 font-sans text-sm leading-relaxed md:text-[15px]">{subtitle}</p>
          </div>
          <p className="text-foreground/95 border-border/80 rounded-2xl border bg-muted/50 px-4 py-3.5 font-sans text-sm leading-relaxed md:text-[15px]">
            <span className="text-primary font-semibold">Advisor read · </span>
            {summaryLine}
          </p>
        </div>
        <div className="flex w-full shrink-0 flex-col items-stretch gap-3 sm:flex-row sm:items-center lg:w-auto lg:flex-col lg:items-end">
          <div className="text-muted-foreground flex flex-wrap items-center justify-end gap-2 font-sans text-xs">
            <span className="tabular-nums">Last updated {updatedLabel}</span>
            {badge}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">{utility}</div>
        </div>
      </div>
    </div>
  );
}
