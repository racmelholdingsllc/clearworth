"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { createDebt, deleteDebt, updateDebt } from "@/actions/debts";
import type { Account, Debt, DebtType } from "@/types/database";
import {
  buildAmortizationSchedule,
  levelPaymentCents,
  orderDebts,
  projectCreditCardPayoff,
  remainingMonthsToMaturity,
  simulateMultiDebtPayoff,
  type MortgageAccrualMode,
  type StrategyName,
} from "@/lib/finance/debt-strategies";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { AmortizationBalanceChart } from "@/components/charts/amortization-balance-chart";
import { DebtCompositionDonut } from "@/components/charts/debt-composition-donut";
import { DebtPayoffComparisonChart } from "@/components/charts/debt-payoff-comparison-chart";

const DEBT_LABELS: Record<DebtType, string> = {
  credit_card: "Credit card",
  auto_loan: "Auto loan",
  mortgage: "Mortgage",
  student_loan: "Student loan",
  installment: "Installment",
  other: "Other",
};

const DEBT_TYPES = Object.keys(DEBT_LABELS) as DebtType[];

function isDebtActiveForModel(d: Debt): boolean {
  return (d.status ?? "active").toLowerCase() !== "paid_off";
}

export function LiabilitiesPanel({
  debts,
  accounts,
}: {
  debts: Debt[];
  accounts: Account[];
}) {
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Debt | null>(null);
  const [pending, start] = useTransition();
  const [strategy, setStrategy] = useState<StrategyName>("avalanche");
  const [extraDollars, setExtraDollars] = useState("500");

  const modelDebts = useMemo(() => debts.filter(isDebtActiveForModel), [debts]);

  const [amortDebtId, setAmortDebtId] = useState<string>(modelDebts[0]?.id ?? "");
  const [amortExtraDollars, setAmortExtraDollars] = useState("0");
  const [amortAccrual, setAmortAccrual] = useState<MortgageAccrualMode>("us_nominal_monthly");

  const extraCents = useMemo(() => {
    const c = parseMoneyInput(extraDollars);
    return c ?? 0;
  }, [extraDollars]);

  const sim = useMemo(
    () => simulateMultiDebtPayoff(modelDebts, strategy, extraCents),
    [modelDebts, strategy, extraCents]
  );

  const payoffCompare = useMemo(() => {
    const s0 = simulateMultiDebtPayoff(modelDebts, "snowball", 0);
    const se = simulateMultiDebtPayoff(modelDebts, "snowball", extraCents);
    const a0 = simulateMultiDebtPayoff(modelDebts, "avalanche", 0);
    const ae = simulateMultiDebtPayoff(modelDebts, "avalanche", extraCents);
    return {
      snowMin: s0.months,
      snowExtra: se.months,
      avMin: a0.months,
      avExtra: ae.months,
    };
  }, [modelDebts, extraCents]);

  const ordered = useMemo(() => orderDebts(modelDebts, strategy), [modelDebts, strategy]);

  const amortDebt = modelDebts.find((d) => d.id === amortDebtId) ?? modelDebts[0];
  const amortPaymentCents =
    (amortDebt?.minimum_payment_cents ?? 0) +
    (parseMoneyInput(amortExtraDollars) ?? 0);

  const schedule = useMemo(() => {
    if (!amortDebt) return [];
    return buildAmortizationSchedule(
      amortDebt.balance_cents,
      amortDebt.interest_rate_apr,
      Math.max(amortPaymentCents, 1),
      { maxMonths: 360, accrual: amortAccrual }
    ).slice(0, 36);
  }, [amortDebt, amortPaymentCents, amortAccrual]);

  const singleProject = useMemo(() => {
    if (!amortDebt) return null;
    return projectCreditCardPayoff(
      amortDebt.balance_cents,
      amortDebt.interest_rate_apr,
      Math.max(amortPaymentCents, 1),
      { accrual: amortAccrual }
    );
  }, [amortDebt, amortPaymentCents, amortAccrual]);

  const amortRemainingMonths = useMemo(
    () => remainingMonthsToMaturity(amortDebt?.maturity_date),
    [amortDebt?.maturity_date]
  );

  const suggestedLevelPayment = useMemo(() => {
    if (!amortDebt || amortDebt.debt_type !== "mortgage" || !amortRemainingMonths) return null;
    return levelPaymentCents(
      amortDebt.balance_cents,
      amortDebt.interest_rate_apr,
      amortRemainingMonths,
      amortAccrual
    );
  }, [amortDebt, amortRemainingMonths, amortAccrual]);

  return (
    <Tabs defaultValue="debts" className="space-y-6">
      <TabsList>
        <TabsTrigger value="debts">Debts</TabsTrigger>
        <TabsTrigger value="strategies">Payoff strategies</TabsTrigger>
        <TabsTrigger value="amortization">Amortization</TabsTrigger>
      </TabsList>

      <TabsContent value="debts" className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-muted-foreground text-sm">
            {debts.length} liability record{debts.length === 1 ? "" : "s"}
          </p>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className="gap-1">
                <Plus className="size-4" />
                Add debt
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
              <DialogHeader>
                <DialogTitle>New liability</DialogTitle>
                <DialogDescription>Track APR, minimums, and due dates.</DialogDescription>
              </DialogHeader>
              <DebtForm
                accounts={accounts}
                onDone={() => setOpen(false)}
                pending={pending}
                start={start}
                action={createDebt}
              />
            </DialogContent>
          </Dialog>
        </div>

        {debts.length > 0 ? (
          <div className="rounded-3xl border border-border/50 bg-muted/10 px-4 py-8">
            <p className="text-muted-foreground mb-1 text-center text-[11px] font-bold uppercase tracking-[0.18em]">
              Balance mix
            </p>
            <DebtCompositionDonut debts={modelDebts} />
          </div>
        ) : null}

        <div className="rounded-xl border border-border/60">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Lender</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead className="text-right">APR</TableHead>
                <TableHead className="text-right">Min pay</TableHead>
                <TableHead className="w-[52px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {debts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-muted-foreground h-24 text-center text-sm">
                    No debts yet. Add credit cards, loans, or mortgages.
                  </TableCell>
                </TableRow>
              ) : (
                debts.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <span className="font-medium">{d.name}</span>
                        <div className="flex flex-wrap gap-1">
                          {d.needs_confirmation ? (
                            <Badge variant="outline" className="text-[10px] font-normal">
                              Needs confirmation
                            </Badge>
                          ) : null}
                          {d.is_seed_estimated ? (
                            <Badge variant="secondary" className="text-[10px] font-normal">
                              Demo estimate
                            </Badge>
                          ) : null}
                          {(d.status ?? "active") === "paid_off" ? (
                            <Badge variant="outline" className="text-[10px] font-normal">
                              Paid off
                            </Badge>
                          ) : null}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground max-w-[140px] truncate text-sm">
                      {d.lender ?? "—"}
                    </TableCell>
                    <TableCell>{DEBT_LABELS[d.debt_type]}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(d.balance_cents)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {Number(d.interest_rate_apr ?? 0).toFixed(2)}%
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(d.minimum_payment_cents)}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="size-8">
                            <MoreHorizontal className="size-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setEdit(d)}>
                            <Pencil className="mr-2 size-4" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={() => {
                              if (!confirm(`Remove “${d.name}”?`)) return;
                              start(async () => {
                                const r = await deleteDebt(d.id);
                                if ("error" in r && r.error) toast.error(r.error);
                                else toast.success("Debt removed");
                              });
                            }}
                          >
                            <Trash2 className="mr-2 size-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        <Dialog open={!!edit} onOpenChange={(v) => !v && setEdit(null)}>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Edit liability</DialogTitle>
              <DialogDescription>Update balance as statements arrive.</DialogDescription>
            </DialogHeader>
            {edit ? (
              <DebtForm
                accounts={accounts}
                debt={edit}
                onDone={() => setEdit(null)}
                pending={pending}
                start={start}
                action={(fd) => updateDebt(edit.id, fd)}
              />
            ) : null}
          </DialogContent>
        </Dialog>
      </TabsContent>

      <TabsContent value="strategies" className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-border/60 bg-muted/10 p-4">
            <Label>Strategy</Label>
            <Select
              value={strategy}
              onValueChange={(v) => setStrategy(v as StrategyName)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="snowball">Snowball (smallest balance first)</SelectItem>
                <SelectItem value="avalanche">Avalanche (highest APR first)</SelectItem>
              </SelectContent>
            </Select>
            <div className="space-y-2">
              <Label htmlFor="extra">Extra monthly payment (USD)</Label>
              <Input
                id="extra"
                inputMode="decimal"
                value={extraDollars}
                onChange={(e) => setExtraDollars(e.target.value)}
              />
            </div>
            <div className="rounded-lg border border-border/50 bg-background p-3 text-sm">
              <p className="font-medium">Simulated timeline</p>
              <p className="text-muted-foreground mt-2">
                {sim.months != null ? (
                  <>
                    <span className="font-semibold text-foreground">{sim.months} months</span> to clear
                    all modeled debts (minimums + extra).
                  </>
                ) : (
                  "Payments may not cover interest on at least one line — increase extra or minimums."
                )}
              </p>
              {sim.totalInterestCents != null ? (
                <p className="text-muted-foreground mt-2">
                  Approx. interest paid:{" "}
                  <span className="font-medium text-foreground">
                    {formatMoney(sim.totalInterestCents)}
                  </span>
                </p>
              ) : null}
            </div>
          </div>
          <div className="rounded-xl border border-border/60 p-4">
            <p className="text-sm font-medium">Payoff order</p>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
              {ordered.length === 0 ? (
                <li className="text-muted-foreground">Add debts to see ordering.</li>
              ) : (
                ordered.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center gap-2">
                    <span>{d.name}</span>
                    <Badge variant="secondary" className="tabular-nums">
                      {formatMoney(d.balance_cents)}
                    </Badge>
                    <span className="text-muted-foreground text-xs">
                      {Number(d.interest_rate_apr ?? 0).toFixed(2)}% APR
                    </span>
                  </li>
                ))
              )}
            </ol>
          </div>
        </div>
        {modelDebts.length > 0 ? (
          <div className="rounded-3xl border border-border/50 bg-muted/10 p-4">
            <p className="text-muted-foreground mb-3 text-center text-[11px] font-bold uppercase tracking-[0.18em]">
              Months to debt-free (vs your extra payment)
            </p>
            <DebtPayoffComparisonChart
              snowMin={payoffCompare.snowMin}
              snowExtra={payoffCompare.snowExtra}
              avMin={payoffCompare.avMin}
              avExtra={payoffCompare.avExtra}
              hasDebts
            />
          </div>
        ) : null}

        <p className="text-muted-foreground text-xs leading-relaxed">
          Simulation uses a revolving-style monthly interest accrual per debt. It is illustrative — consult your
          statements for exact interest methods and fees.
        </p>
      </TabsContent>

      <TabsContent value="amortization" className="space-y-4">
        {modelDebts.length === 0 ? (
          <p className="text-muted-foreground text-sm">Add a debt to preview principal vs interest.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-4">
              <div className="space-y-2">
                <Label>Debt</Label>
                <Select value={amortDebtId} onValueChange={setAmortDebtId}>
                  <SelectTrigger className="min-w-[220px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {modelDebts.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="amort-extra">Extra on top of monthly payment (USD / mo)</Label>
                <Input
                  id="amort-extra"
                  className="w-40"
                  inputMode="decimal"
                  value={amortExtraDollars}
                  onChange={(e) => setAmortExtraDollars(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Interest accrual</Label>
                <Select
                  value={amortAccrual}
                  onValueChange={(v) => setAmortAccrual(v as MortgageAccrualMode)}
                >
                  <SelectTrigger className="min-w-[260px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="us_nominal_monthly">
                      US — APR ÷ 12 monthly (typical US fixed mortgage)
                    </SelectItem>
                    <SelectItem value="canadian_nominal_semi_annual">
                      Canada — nominal, compounded semi-annually
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {amortDebt?.debt_type === "mortgage" ? (
              <div className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-xs leading-relaxed">
                <p className="font-medium text-foreground">Home loan schedule</p>
                <p className="text-muted-foreground mt-1">
                  Enter your actual <span className="text-foreground">P&amp;I</span> (principal + interest) in the debt
                  record&apos;s minimum payment field. Escrow (taxes/insurance) is not amortized here. The table uses
                  constant payment, interest on remaining balance, then principal — same structure as a standard
                  fixed-rate amortization when your APR is the note rate.
                </p>
                {suggestedLevelPayment != null && amortRemainingMonths != null ? (
                  <p className="text-muted-foreground mt-2">
                    Cross-check: from today&apos;s balance and ~{amortRemainingMonths} month(s) to your maturity date,
                    a <span className="text-foreground">level P&amp;I</span> at this APR would be about{" "}
                    <span className="font-medium tabular-nums text-foreground">
                      {formatMoney(suggestedLevelPayment)}
                    </span>
                    /mo (ignores rounding vs your servicer).
                  </p>
                ) : null}
              </div>
            ) : null}
            {singleProject ? (
              <p className="text-sm">
                Payoff in{" "}
                <span className="font-semibold">
                  {singleProject.months != null ? `${singleProject.months} months` : "—"}
                </span>
                {singleProject.totalPaidCents != null ? (
                  <>
                    {" "}
                    · Total paid ≈{" "}
                    <span className="font-medium tabular-nums">
                      {formatMoney(singleProject.totalPaidCents)}
                    </span>
                  </>
                ) : null}
              </p>
            ) : null}
            {schedule.length > 0 ? (
              <div className="rounded-2xl border border-border/50 bg-muted/10 p-4">
                <p className="text-muted-foreground mb-2 text-xs font-semibold">Remaining balance curve</p>
                <AmortizationBalanceChart schedule={schedule} />
              </div>
            ) : null}
            <ScrollArea className="h-[320px] rounded-xl border border-border/60">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Mo</TableHead>
                    <TableHead className="text-right">Payment</TableHead>
                    <TableHead className="text-right">Principal</TableHead>
                    <TableHead className="text-right">Interest</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {schedule.map((row) => (
                    <TableRow key={row.month}>
                      <TableCell>{row.month}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(row.paymentCents)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(row.principalCents)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(row.interestCents)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(row.balanceAfterCents)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
            <p className="text-muted-foreground text-xs leading-relaxed">
              Showing first 36 months. Scheduled payment = monthly payment from the debt record + extra (
              {formatMoney(amortPaymentCents)}/mo). Final payoff month may differ slightly from your lender due to
              per-period rounding and day-count rules.
            </p>
          </>
        )}
      </TabsContent>
    </Tabs>
  );
}

function DebtForm({
  accounts,
  debt,
  onDone,
  pending,
  start,
  action,
}: {
  accounts: Account[];
  debt?: Debt;
  onDone: () => void;
  pending: boolean;
  start: (fn: () => void) => void;
  action: (fd: FormData) => Promise<{ error?: string; success?: boolean }>;
}) {
  const [balanceText, setBalanceText] = useState(
    debt ? (debt.balance_cents / 100).toFixed(2) : ""
  );
  const [origText, setOrigText] = useState(
    debt ? (debt.original_balance_cents / 100).toFixed(2) : ""
  );
  const [minText, setMinText] = useState(
    debt ? (debt.minimum_payment_cents / 100).toFixed(2) : ""
  );
  const [debtType, setDebtType] = useState<DebtType>(debt?.debt_type ?? "credit_card");
  const [status, setStatus] = useState<"active" | "paid_off">(debt?.status ?? "active");
  const [linkedAccountId, setLinkedAccountId] = useState<string>(
    debt?.linked_account_id ?? "__none__"
  );

  return (
    <form
      className="space-y-4"
      action={(fd) => {
        const bal = parseMoneyInput(balanceText);
        const orig = parseMoneyInput(origText);
        const min = parseMoneyInput(minText);
        if (bal === null || min === null) {
          toast.error("Balance and minimum payment must be valid numbers.");
          return;
        }
        fd.set("balance_cents", String(bal));
        fd.set("original_balance_cents", String(orig ?? bal));
        fd.set("minimum_payment_cents", String(min));
        fd.set("debt_type", debtType);
        fd.set("status", status);
        fd.set("linked_account_id", linkedAccountId === "__none__" ? "" : linkedAccountId);
        start(async () => {
          const r = await action(fd);
          if ("error" in r && r.error) {
            toast.error(r.error);
            return;
          }
          toast.success(debt ? "Debt updated" : "Debt created");
          onDone();
        });
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="d-name">Name</Label>
        <Input id="d-name" name="name" required defaultValue={debt?.name} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="d-lender">Lender / servicer</Label>
        <Input id="d-lender" name="lender" placeholder="e.g. Chase" defaultValue={debt?.lender ?? ""} />
      </div>
      <div className="space-y-2">
        <Label>Status</Label>
        <Select value={status} onValueChange={(v) => setStatus(v as "active" | "paid_off")}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="paid_off">Paid off</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label>Linked account (e.g. credit card)</Label>
        <Select value={linkedAccountId} onValueChange={setLinkedAccountId}>
          <SelectTrigger>
            <SelectValue placeholder="None" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none__">None</SelectItem>
            {accounts.map((a) => (
              <SelectItem key={a.id} value={a.id}>
                {a.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label>Type</Label>
        <Select value={debtType} onValueChange={(v) => setDebtType(v as DebtType)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DEBT_TYPES.map((t) => (
              <SelectItem key={t} value={t}>
                {DEBT_LABELS[t]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Current balance (USD)</Label>
          <Input
            inputMode="decimal"
            value={balanceText}
            onChange={(e) => setBalanceText(e.target.value)}
            required
          />
        </div>
        <div className="space-y-2">
          <Label>Original balance (USD)</Label>
          <Input
            inputMode="decimal"
            value={origText}
            onChange={(e) => setOrigText(e.target.value)}
            placeholder="Optional"
          />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="apr">APR %</Label>
          <Input
            id="apr"
            name="interest_rate_apr"
            type="number"
            step="0.01"
            min={0}
            max={80}
            required
            defaultValue={debt?.interest_rate_apr ?? ""}
          />
        </div>
        <div className="space-y-2">
          <Label>Minimum payment (USD)</Label>
          <Input
            inputMode="decimal"
            value={minText}
            onChange={(e) => setMinText(e.target.value)}
            required
          />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="due">Due day (1–31)</Label>
          <Input
            id="due"
            name="due_day_of_month"
            type="number"
            min={1}
            max={31}
            defaultValue={debt?.due_day_of_month ?? ""}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="mat">Maturity date</Label>
          <Input
            id="mat"
            name="maturity_date"
            type="date"
            defaultValue={debt?.maturity_date?.slice(0, 10) ?? ""}
          />
        </div>
      </div>
      <DialogFooter>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : debt ? "Save" : "Create"}
        </Button>
      </DialogFooter>
    </form>
  );
}
