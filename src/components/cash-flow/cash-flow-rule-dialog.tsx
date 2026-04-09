"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { createCashFlowRule, type CashFlowRuleInput } from "@/actions/cash-flow";
import type {
  Account,
  CashFlowBillSubtype,
  CashFlowEventType,
  CashFlowFrequency,
  CashFlowIncomeSubtype,
  CashFlowSplitType,
  Category,
  Debt,
} from "@/types/database";
import { parseMoneyInput } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";

const EVENT_LABELS: Record<CashFlowEventType, string> = {
  income: "Income",
  bill: "Bill",
  transfer: "Transfer",
  planned_spend: "Planned spend",
};

const FREQ_LABELS: Record<CashFlowFrequency, string> = {
  weekly: "Weekly",
  biweekly: "Biweekly",
  semimonthly: "Semimonthly (twice per month)",
  monthly: "Monthly",
  quarterly: "Quarterly",
  yearly: "Yearly",
  custom: "Custom interval (days)",
};

const INCOME_SUB: { value: CashFlowIncomeSubtype; label: string }[] = [
  { value: "salary", label: "Salary" },
  { value: "bonus", label: "Bonus" },
  { value: "commission", label: "Commission" },
  { value: "side_income", label: "Side income" },
];

const BILL_SUB: { value: CashFlowBillSubtype; label: string }[] = [
  { value: "mortgage", label: "Mortgage" },
  { value: "auto_loan", label: "Auto loan" },
  { value: "student_loan", label: "Student loan" },
  { value: "insurance", label: "Insurance" },
  { value: "subscription", label: "Subscription" },
  { value: "utility", label: "Utility" },
  { value: "credit_card", label: "Credit card" },
  { value: "other", label: "Other" },
];

const SPLIT_LABELS: Record<CashFlowSplitType, string> = {
  fixed_amount: "Fixed amount",
  percentage: "Percentage of gross",
  remainder: "Remainder to this account",
};

const DOW: { value: string; label: string }[] = [
  { value: "0", label: "Sunday" },
  { value: "1", label: "Monday" },
  { value: "2", label: "Tuesday" },
  { value: "3", label: "Wednesday" },
  { value: "4", label: "Thursday" },
  { value: "5", label: "Friday" },
  { value: "6", label: "Saturday" },
];

type SplitFormRow = {
  key: string;
  split_type: CashFlowSplitType;
  amountStr: string;
  percentStr: string;
  target_account_id: string;
};

export function CashFlowRuleDialog({
  open,
  onOpenChange,
  accounts,
  debts,
  categories,
  todayIso,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  accounts: Account[];
  debts: Debt[];
  categories: Category[];
  todayIso: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [eventType, setEventType] = useState<CashFlowEventType>("income");
  const [incomeSubtype, setIncomeSubtype] = useState<CashFlowIncomeSubtype | "">("salary");
  const [billSubtype, setBillSubtype] = useState<CashFlowBillSubtype | "">("utility");
  const [frequency, setFrequency] = useState<CashFlowFrequency>("monthly");
  const [customDays, setCustomDays] = useState("30");
  const [amountStr, setAmountStr] = useState("");
  const [amountEstimate, setAmountEstimate] = useState(false);
  const [sourceId, setSourceId] = useState<string>("");
  const [destId, setDestId] = useState<string>("");
  const [debtId, setDebtId] = useState<string>("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [startDate, setStartDate] = useState(todayIso);
  const [endDate, setEndDate] = useState("");
  const [autopay, setAutopay] = useState(false);
  const [notes, setNotes] = useState("");
  const [weeklyDow, setWeeklyDow] = useState("1");
  const [monthlyDom, setMonthlyDom] = useState("1");
  const [secondDom, setSecondDom] = useState("15");
  const [biweeklyAnchor, setBiweeklyAnchor] = useState(todayIso);
  const [splits, setSplits] = useState<SplitFormRow[]>([]);

  useEffect(() => {
    if (!open) return;
    setName("");
    setEventType("income");
    setIncomeSubtype("salary");
    setBillSubtype("utility");
    setFrequency("monthly");
    setCustomDays("30");
    setAmountStr("");
    setAmountEstimate(false);
    setSourceId(accounts[0]?.id ?? "");
    setDestId(accounts.find((a) => a.type === "checking")?.id ?? accounts[0]?.id ?? "");
    setDebtId("");
    setCategoryId("");
    setStartDate(todayIso);
    setEndDate("");
    setAutopay(false);
    setNotes("");
    setWeeklyDow("1");
    setMonthlyDom("1");
    setSecondDom("15");
    setBiweeklyAnchor(todayIso);
    setSplits([]);
  }, [open, todayIso, accounts]);

  const canSubmit = useMemo(() => name.trim().length > 0 && amountStr.trim().length > 0, [name, amountStr]);

  function addSplit() {
    const target = accounts.find((a) => a.type === "savings")?.id ?? accounts[0]?.id ?? "";
    setSplits((prev) => [
      ...prev,
      {
        key: crypto.randomUUID(),
        split_type: "fixed_amount",
        amountStr: "100",
        percentStr: "10",
        target_account_id: target,
      },
    ]);
  }

  function updateSplit(key: string, patch: Partial<SplitFormRow>) {
    setSplits((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function removeSplit(key: string) {
    setSplits((prev) => prev.filter((r) => r.key !== key));
  }

  function buildPayload(): CashFlowRuleInput | null {
    const cents = parseMoneyInput(amountStr);
    if (cents === null || cents <= 0) {
      toast.error("Enter a valid positive amount");
      return null;
    }

    const cleanedSplits: NonNullable<CashFlowRuleInput["splits"]> = [];
    for (let i = 0; i < splits.length; i++) {
      const s = splits[i]!;
      let amount_cents: number | null = null;
      let percent: number | null = null;
      if (s.split_type === "fixed_amount") {
        const c = parseMoneyInput(s.amountStr);
        if (c === null || c < 0) {
          toast.error("Each split needs a valid amount");
          return null;
        }
        amount_cents = c;
      } else if (s.split_type === "percentage") {
        const p = Number.parseFloat(s.percentStr);
        if (Number.isNaN(p) || p < 0 || p > 100) {
          toast.error("Percentage must be 0–100");
          return null;
        }
        percent = p;
      }
      cleanedSplits.push({
        position: i,
        split_type: s.split_type,
        amount_cents,
        percent,
        target_account_id: s.target_account_id,
      });
    }

    const payload: CashFlowRuleInput = {
      name: name.trim(),
      event_type: eventType,
      income_subtype: eventType === "income" ? (incomeSubtype || null) : null,
      bill_subtype: eventType === "bill" ? (billSubtype || null) : null,
      frequency,
      custom_interval_days:
        frequency === "custom" ? Number.parseInt(customDays, 10) || null : null,
      amount_cents: cents,
      amount_is_estimate: amountEstimate,
      source_account_id: eventType === "income" ? null : sourceId || null,
      destination_account_id: eventType === "income" || eventType === "transfer" ? destId || null : null,
      debt_id: eventType === "bill" && debtId ? debtId : null,
      category_id: categoryId || null,
      start_date: startDate,
      end_date: endDate.trim() ? endDate : null,
      autopay,
      notes: notes.trim() || null,
      is_active: true,
      weekly_dow: frequency === "weekly" ? Number.parseInt(weeklyDow, 10) : null,
      monthly_dom:
        frequency === "monthly" ||
        frequency === "quarterly" ||
        frequency === "yearly" ||
        frequency === "semimonthly"
          ? Number.parseInt(monthlyDom, 10) || 1
          : null,
      semimonthly_second_dom: frequency === "semimonthly" ? Number.parseInt(secondDom, 10) || 15 : null,
      biweekly_anchor: frequency === "biweekly" ? biweeklyAnchor : null,
      splits: eventType === "income" && cleanedSplits.length > 0 ? cleanedSplits : undefined,
    };

    if (eventType === "bill" || eventType === "planned_spend") {
      payload.destination_account_id = null;
    }

    return payload;
  }

  function onSubmit() {
    const payload = buildPayload();
    if (!payload) return;
    start(async () => {
      const res = await createCashFlowRule(payload);
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Recurring rule created");
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[min(90vh,880px)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New recurring cash flow rule</DialogTitle>
          <DialogDescription>
            Model expected movement — forecasts and advisor insights use these schedules with your live balances.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="cf-name">Name</Label>
            <Input
              id="cf-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Biweekly paycheck"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Type</Label>
              <Select
                value={eventType}
                onValueChange={(v) => setEventType(v as CashFlowEventType)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(EVENT_LABELS) as CashFlowEventType[]).map((k) => (
                    <SelectItem key={k} value={k}>
                      {EVENT_LABELS[k]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Frequency</Label>
              <Select
                value={frequency}
                onValueChange={(v) => setFrequency(v as CashFlowFrequency)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(FREQ_LABELS) as CashFlowFrequency[]).map((k) => (
                    <SelectItem key={k} value={k}>
                      {FREQ_LABELS[k]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {eventType === "income" ? (
            <div className="space-y-2">
              <Label>Income kind</Label>
              <Select
                value={incomeSubtype || "salary"}
                onValueChange={(v) => setIncomeSubtype(v as CashFlowIncomeSubtype)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {INCOME_SUB.map((x) => (
                    <SelectItem key={x.value} value={x.value}>
                      {x.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          {eventType === "bill" ? (
            <div className="space-y-2">
              <Label>Bill kind</Label>
              <Select
                value={billSubtype || "utility"}
                onValueChange={(v) => setBillSubtype(v as CashFlowBillSubtype)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BILL_SUB.map((x) => (
                    <SelectItem key={x.value} value={x.value}>
                      {x.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          {frequency === "weekly" ? (
            <div className="space-y-2">
              <Label>Day of week</Label>
              <Select value={weeklyDow} onValueChange={setWeeklyDow}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DOW.map((d) => (
                    <SelectItem key={d.value} value={d.value}>
                      {d.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          {frequency === "biweekly" ? (
            <div className="space-y-2">
              <Label>Anchor date (first / next pay date)</Label>
              <Input type="date" value={biweeklyAnchor} onChange={(e) => setBiweeklyAnchor(e.target.value)} />
            </div>
          ) : null}

          {(frequency === "monthly" || frequency === "quarterly" || frequency === "yearly") ? (
            <div className="space-y-2">
              <Label>Day of month (1–31)</Label>
              <Input
                type="number"
                min={1}
                max={31}
                value={monthlyDom}
                onChange={(e) => setMonthlyDom(e.target.value)}
              />
            </div>
          ) : null}

          {frequency === "semimonthly" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>First day of month</Label>
                <Input
                  type="number"
                  min={1}
                  max={31}
                  value={monthlyDom}
                  onChange={(e) => setMonthlyDom(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Second day of month</Label>
                <Input
                  type="number"
                  min={1}
                  max={31}
                  value={secondDom}
                  onChange={(e) => setSecondDom(e.target.value)}
                />
              </div>
            </div>
          ) : null}

          {frequency === "custom" ? (
            <div className="space-y-2">
              <Label>Every N days</Label>
              <Input type="number" min={1} value={customDays} onChange={(e) => setCustomDays(e.target.value)} />
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="cf-start">Start date</Label>
              <Input type="date" id="cf-start" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cf-end">End date (optional)</Label>
              <Input type="date" id="cf-end" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="cf-amt">
              Amount (USD) {eventType === "income" ? "· gross per occurrence" : "· per occurrence"}
            </Label>
            <Input
              id="cf-amt"
              inputMode="decimal"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              placeholder="0.00"
            />
            <label className="text-muted-foreground flex items-center gap-2 text-xs">
              <Checkbox checked={amountEstimate} onCheckedChange={(c) => setAmountEstimate(c === true)} />
              Amount is an estimate
            </label>
          </div>

          {eventType === "income" || eventType === "transfer" ? (
            <div className="space-y-2">
              <Label>{eventType === "transfer" ? "To account" : "Main deposit (remainder)"}</Label>
              <Select value={destId} onValueChange={setDestId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select account" />
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          {eventType === "bill" || eventType === "planned_spend" || eventType === "transfer" ? (
            <div className="space-y-2">
              <Label>{eventType === "transfer" ? "From account" : "Pay from"}</Label>
              <Select value={sourceId} onValueChange={setSourceId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select account" />
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          {eventType === "bill" ? (
            <div className="space-y-2">
              <Label>Linked liability (optional)</Label>
              <Select value={debtId || "__none__"} onValueChange={(v) => setDebtId(v === "__none__" ? "" : v)}>
                <SelectTrigger>
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">None</SelectItem>
                  {debts.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          <div className="space-y-2">
            <Label>Category (optional)</Label>
            <Select value={categoryId || "__none__"} onValueChange={(v) => setCategoryId(v === "__none__" ? "" : v)}>
              <SelectTrigger>
                <SelectValue placeholder="None" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">None</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={autopay} onCheckedChange={(c) => setAutopay(c === true)} />
            Autopay / auto-transfer
          </label>

          <div className="space-y-2">
            <Label htmlFor="cf-notes">Notes</Label>
            <Textarea id="cf-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </div>

          {eventType === "income" ? (
            <>
              <Separator className="my-2" />
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium">Paycheck split routing</p>
                  <p className="text-muted-foreground text-xs">
                    Fixed amounts and percentages apply first; remainder flows to the main deposit account above.
                  </p>
                </div>
                <Button type="button" variant="outline" size="sm" className="gap-1" onClick={addSplit}>
                  <Plus className="size-3.5" />
                  Add split
                </Button>
              </div>
              {splits.length === 0 ? (
                <p className="text-muted-foreground text-xs">No splits — full gross deposits to the main account.</p>
              ) : (
                <div className="space-y-3">
                  {splits.map((s) => (
                    <div
                      key={s.key}
                      className="border-border/80 space-y-2 rounded-xl border bg-muted/20 p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <Select
                          value={s.split_type}
                          onValueChange={(v) => updateSplit(s.key, { split_type: v as CashFlowSplitType })}
                        >
                          <SelectTrigger className="h-9">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {(Object.keys(SPLIT_LABELS) as CashFlowSplitType[]).map((k) => (
                              <SelectItem key={k} value={k}>
                                {SPLIT_LABELS[k]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="shrink-0"
                          onClick={() => removeSplit(s.key)}
                          aria-label="Remove split"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                      {s.split_type === "fixed_amount" ? (
                        <Input
                          placeholder="Amount USD"
                          value={s.amountStr}
                          onChange={(e) => updateSplit(s.key, { amountStr: e.target.value })}
                        />
                      ) : null}
                      {s.split_type === "percentage" ? (
                        <Input
                          placeholder="Percent e.g. 10"
                          value={s.percentStr}
                          onChange={(e) => updateSplit(s.key, { percentStr: e.target.value })}
                        />
                      ) : null}
                      <Select
                        value={s.target_account_id}
                        onValueChange={(v) => updateSplit(s.key, { target_account_id: v })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Target account" />
                        </SelectTrigger>
                        <SelectContent>
                          {accounts.map((a) => (
                            <SelectItem key={a.id} value={a.id}>
                              {a.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : null}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" disabled={!canSubmit || pending} onClick={() => void onSubmit()}>
            {pending ? "Saving…" : "Create rule"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
