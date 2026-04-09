import { AppPageShell } from "@/components/layout/app-page-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export default function DashboardLoading() {
  return (
    <AppPageShell>
      <div className="flex flex-col gap-10 md:gap-12">
        <div className="border-border/40 space-y-4 rounded-2xl border bg-muted/20 p-6 md:p-8">
          <Skeleton className="h-8 w-52" />
          <Skeleton className="h-4 w-full max-w-md" />
          <Skeleton className="h-[4.5rem] w-full max-w-2xl rounded-xl" />
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Skeleton className="h-8 w-28" />
            <Skeleton className="h-8 w-32" />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="border-border/50 space-y-3 rounded-2xl border bg-card p-5 shadow-sm"
            >
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-9 w-36" />
              <Skeleton className="h-3 w-full" />
            </div>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-3 lg:gap-8">
          <Card className="border-border/50 lg:col-span-2 overflow-hidden rounded-2xl shadow-sm">
            <CardHeader className="space-y-3 border-b border-border/40 bg-muted/15">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-full max-w-lg" />
              <div className="flex justify-end gap-2">
                <Skeleton className="h-8 w-24" />
                <Skeleton className="h-8 w-40" />
              </div>
            </CardHeader>
            <CardContent className="p-6">
              <Skeleton className="h-[300px] w-full rounded-xl" />
            </CardContent>
          </Card>
          <Card className="border-border/50 rounded-2xl shadow-sm">
            <CardHeader className="border-b border-border/40 bg-muted/15">
              <Skeleton className="h-5 w-36" />
              <Skeleton className="mt-2 h-4 w-full" />
            </CardHeader>
            <CardContent className="space-y-3 p-6">
              <Skeleton className="h-16 w-full rounded-xl" />
              <Skeleton className="h-16 w-full rounded-xl" />
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
          <Card className="border-border/50 rounded-2xl shadow-sm">
            <CardHeader className="border-b border-border/40 bg-muted/15">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="mt-2 h-12 w-full" />
            </CardHeader>
            <CardContent className="grid gap-4 p-6 sm:grid-cols-2">
              <Skeleton className="h-40 rounded-2xl" />
              <Skeleton className="h-40 rounded-2xl" />
            </CardContent>
          </Card>
          <Card className="border-border/50 rounded-2xl shadow-sm">
            <CardHeader className="border-b border-border/40 bg-muted/15">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="mt-2 h-4 w-full" />
            </CardHeader>
            <CardContent className="space-y-3 p-6">
              <Skeleton className="h-28 rounded-2xl" />
              <Skeleton className="h-28 rounded-2xl" />
            </CardContent>
          </Card>
        </div>
      </div>
    </AppPageShell>
  );
}
