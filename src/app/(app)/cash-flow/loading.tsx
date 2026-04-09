import { AppPageShell } from "@/components/layout/app-page-shell";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function CashFlowLoading() {
  return (
    <AppPageShell>
      <PageHeader title="Cash Flow" description="Loading scheduled rules and forecasts…" />
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-32 rounded-2xl" />
      </div>
      <Skeleton className="mt-8 h-72 rounded-2xl" />
    </AppPageShell>
  );
}
