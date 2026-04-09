"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { seedDemoData } from "@/actions/seed";
import { Button } from "@/components/ui/button";

export function SeedDemoButton() {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <Button
      type="button"
      variant="secondary"
      disabled={pending}
      onClick={() => {
        start(async () => {
          const r = await seedDemoData();
          if ("error" in r && r.error) {
            toast.error(r.error);
            return;
          }
          toast.success(
            "Starter financial structure loaded — review and confirm balances in each section."
          );
          router.refresh();
        });
      }}
    >
      {pending ? "Seeding…" : "Load starter demo"}
    </Button>
  );
}
