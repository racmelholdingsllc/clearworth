"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { refreshAdvisorInsights } from "@/actions/advisor";
import { Button } from "@/components/ui/button";

export function RefreshInsightsButton() {
  const [pending, start] = useTransition();

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={pending}
      className="shrink-0"
      onClick={() => {
        start(async () => {
          const r = await refreshAdvisorInsights();
          if ("error" in r && r.error) {
            toast.error(r.error);
            return;
          }
          toast.success(
            "count" in r
              ? `Generated ${r.count} insight${r.count === 1 ? "" : "s"}.`
              : "Insights updated."
          );
        });
      }}
    >
      {pending ? "Refreshing…" : "Refresh advisor"}
    </Button>
  );
}
