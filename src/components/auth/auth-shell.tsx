import Link from "next/link";
import { Wallet } from "lucide-react";

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <div className="flex min-h-svh flex-1 items-center justify-center p-6">
      <div className="w-full max-w-md space-y-8">
        <div className="space-y-3 text-center">
          <Link href="/" className="inline-flex items-center justify-center gap-2 font-semibold tracking-tight">
            <span className="text-primary flex size-11 items-center justify-center rounded-2xl bg-chart-1/15">
              <Wallet className="size-5" strokeWidth={1.75} aria-hidden />
            </span>
            <span className="text-lg">ClearWorth</span>
          </Link>
          <h1 className="font-heading text-foreground text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-muted-foreground px-2 text-sm leading-relaxed">{subtitle}</p>
        </div>
        <div className="border-border/80 cw-card p-8">
          {children}
        </div>
        <p className="text-muted-foreground px-2 text-center text-xs leading-relaxed">{footer}</p>
      </div>
    </div>
  );
}
