"use client";

import { useId, useState, useTransition } from "react";
import { CalendarPlus, Receipt } from "lucide-react";
import { toast } from "sonner";
import { createBill } from "@/actions/bills";
import { formatMoney, parseMoneyInput } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export type UpcomingBillRow = {
  id: string;
  name: string;
  amount_cents: number;
  due_date: string;
};

function AddBillForm({
  onSuccess,
  idPrefix,
}: {
  onSuccess: () => void;
  idPrefix: string;
}) {
  const [pending, start] = useTransition();

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const formEl = e.currentTarget;
        const raw = new FormData(formEl).get("amount_display");
        const cents = parseMoneyInput(String(raw ?? ""));
        if (cents == null || cents < 0) {
          toast.error("Enter a valid amount.");
          return;
        }
        const fd = new FormData(formEl);
        fd.delete("amount_display");
        fd.set("amount_cents", String(cents));
        start(async () => {
          const r = await createBill(fd);
          if ("error" in r && r.error) {
            toast.error(r.error);
            return;
          }
          toast.success("Bill added.");
          formEl.reset();
          onSuccess();
        });
      }}
    >
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-name`}>Name</Label>
        <Input id={`${idPrefix}-name`} name="name" required placeholder="Rent, utilities…" autoComplete="off" />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-amount`}>Amount (USD)</Label>
        <Input
          id={`${idPrefix}-amount`}
          name="amount_display"
          required
          placeholder="0.00"
          inputMode="decimal"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-due`}>Due date</Label>
        <Input id={`${idPrefix}-due`} name="due_date" type="date" required />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-recurring`}>Recurring (optional)</Label>
        <Input
          id={`${idPrefix}-recurring`}
          name="recurring"
          placeholder="Monthly, quarterly…"
          autoComplete="off"
        />
      </div>
      <DialogFooter>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save bill"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function UpcomingBillsCard({ bills }: { bills: UpcomingBillRow[] }) {
  const [open, setOpen] = useState(false);
  const formId = useId();

  return (
    <Card className="rounded-2xl shadow-sm transition-shadow duration-200 hover:shadow-md">
      <CardHeader className="space-y-1 border-b border-border/40 bg-muted/15 pb-4">
        <div className="flex items-start gap-3">
          <span className="bg-primary/10 text-primary mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl">
            <Receipt className="size-5" strokeWidth={1.75} aria-hidden />
          </span>
          <div>
            <CardTitle className="text-base font-semibold tracking-tight">Upcoming bills</CardTitle>
            <CardDescription className="mt-1 text-[13px] leading-relaxed">
              Scheduled outflows with due dates — used to stress-test liquidity.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 pt-5">
        {bills.length === 0 ? (
          <div className="flex flex-col items-center rounded-xl border border-dashed border-border/70 bg-muted/10 px-4 py-10 text-center">
            <div className="bg-muted text-muted-foreground mb-4 flex size-12 items-center justify-center rounded-2xl">
              <CalendarPlus className="size-6" strokeWidth={1.5} aria-hidden />
            </div>
            <p className="text-foreground text-sm font-medium">No upcoming bills detected</p>
            <p className="text-muted-foreground mx-auto mt-2 max-w-[260px] text-sm leading-relaxed">
              Add recurring bills or import a statement to start forecasting cash flow.
            </p>
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button type="button" className="mt-6" size="sm">
                  Add bill
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Add bill</DialogTitle>
                  <DialogDescription>
                    Due date must be today or later to appear in this list.
                  </DialogDescription>
                </DialogHeader>
                <AddBillForm idPrefix={`empty-${formId}`} onSuccess={() => setOpen(false)} />
              </DialogContent>
            </Dialog>
          </div>
        ) : (
          <ul className="space-y-3">
            {bills.map((b) => (
              <li
                key={b.id}
                className="border-border/40 flex items-center justify-between gap-3 rounded-xl border bg-muted/10 px-3 py-2.5 text-sm"
              >
                <span className="truncate font-medium">{b.name}</span>
                <span className="text-muted-foreground shrink-0 tabular-nums text-xs">
                  {b.due_date} · {formatMoney(b.amount_cents)}
                </span>
              </li>
            ))}
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button type="button" variant="outline" size="sm" className="w-full">
                  Add bill
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Add bill</DialogTitle>
                  <DialogDescription>Due date must be today or later.</DialogDescription>
                </DialogHeader>
                <AddBillForm idPrefix={`list-${formId}`} onSuccess={() => setOpen(false)} />
              </DialogContent>
            </Dialog>
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
