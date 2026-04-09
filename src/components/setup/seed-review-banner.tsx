"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { AlertCircle, ArrowRight, X } from "lucide-react";
import { acknowledgeSeedReview } from "@/actions/profile";
import { Button } from "@/components/ui/button";

export function SeedReviewBanner({ show }: { show: boolean }) {
  const router = useRouter();
  const [dismissedLocal, setDismissedLocal] = useState(false);
  const [pending, start] = useTransition();

  if (!show || dismissedLocal) return null;

  return (
    <div
      role="region"
      aria-label="Starter data review"
      className="border-amber-500/40 bg-amber-500/10 text-foreground border-b px-4 py-3 dark:border-amber-400/30 dark:bg-amber-500/12"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-start gap-3 sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 gap-3">
          <AlertCircle
            className="text-amber-700 dark:text-amber-400 mt-0.5 size-5 shrink-0"
            aria-hidden
          />
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-semibold leading-snug">Review your starter financial data</p>
            <p className="text-muted-foreground text-xs leading-relaxed sm:text-[13px]">
              We prefilled accounts, liabilities, assets, and cash-flow rules from a realistic template. These
              values are <span className="text-foreground font-medium">not permanent</span> — confirm balances,
              APRs, and property/vehicle estimates against your statements. Items marked “Needs confirmation” in
              each section should be verified.
            </p>
          </div>
        </div>
        <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
          <Button variant="secondary" size="sm" className="gap-1 rounded-xl" asChild>
            <Link href="/setup-review">
              Setup review
              <ArrowRight className="size-3.5 opacity-80" aria-hidden />
            </Link>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground gap-1 rounded-xl"
            disabled={pending}
            onClick={() => {
              start(async () => {
                const r = await acknowledgeSeedReview();
                if ("error" in r && r.error) {
                  toast.error(r.error);
                  return;
                }
                setDismissedLocal(true);
                toast.success("Banner dismissed — your data stays editable in each section.");
                router.refresh();
              });
            }}
          >
            <X className="size-3.5" aria-hidden />
            Dismiss banner
          </Button>
        </div>
      </div>
    </div>
  );
}
