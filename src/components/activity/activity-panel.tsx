"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { createCategory } from "@/actions/categories";
import {
  createTransaction,
  deleteTransaction,
  importTransactionsCsv,
  updateTransaction,
} from "@/actions/transactions";
import type { Account, Category, Transaction } from "@/types/database";
import { detectRecurringCandidates } from "@/lib/finance/recurring";
import { CsvImportForm } from "@/components/activity/csv-import-form";
import { TransactionForm } from "@/components/activity/transaction-form";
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
import { Badge } from "@/components/ui/badge";
import { MoreHorizontal, Pencil, Plus, Trash2, Upload } from "lucide-react";

export function ActivityPanel({
  accounts,
  categories,
  transactions,
}: {
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
}) {
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Transaction | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [pending, start] = useTransition();

  const recurring = useMemo(
    () => detectRecurringCandidates(transactions, { minCount: 3 }),
    [transactions]
  );

  const defaultAccount = accounts[0]?.id ?? "";

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm">
          {transactions.length} transaction{transactions.length === 1 ? "" : "s"}
        </p>
        <div className="flex flex-wrap gap-2">
          <Dialog open={categoryOpen} onOpenChange={setCategoryOpen}>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline">
                New category
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-sm">
              <DialogHeader>
                <DialogTitle>New category</DialogTitle>
                <DialogDescription>Use categories to group spending and income in reports.</DialogDescription>
              </DialogHeader>
              <form
                className="space-y-4"
                action={(fd) => {
                  start(async () => {
                    const r = await createCategory(fd);
                    if ("error" in r && r.error) toast.error(r.error);
                    else {
                      toast.success("Category created");
                      setCategoryOpen(false);
                    }
                  });
                }}
              >
                <div className="space-y-2">
                  <Label htmlFor="cat-name">Name</Label>
                  <Input id="cat-name" name="name" required placeholder="Subscriptions" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cat-color">Color (hex, optional)</Label>
                  <Input id="cat-color" name="color" placeholder="#6366f1" />
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={pending}>
                    {pending ? "Saving…" : "Create"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
          <Dialog open={importOpen} onOpenChange={setImportOpen}>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline" className="gap-1">
                <Upload className="size-4" />
                Import CSV
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[min(90vh,820px)] max-w-3xl overflow-y-auto sm:max-w-3xl">
              <DialogHeader>
                <DialogTitle>Import transactions</DialogTitle>
                <DialogDescription>
                  Paste or load a CSV, click <span className="font-medium">Parse &amp; map</span>, then choose which
                  columns are date, description, and amount. Use Debit/Credit when amounts are always positive.
                </DialogDescription>
              </DialogHeader>
              <CsvImportForm
                open={importOpen}
                accounts={accounts}
                defaultAccountId={defaultAccount}
                onDone={() => setImportOpen(false)}
                pending={pending}
                start={start}
              />
            </DialogContent>
          </Dialog>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className="gap-1" disabled={!accounts.length}>
                <Plus className="size-4" />
                Add transaction
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>New transaction</DialogTitle>
                <DialogDescription>Negative amounts reduce account balance.</DialogDescription>
              </DialogHeader>
              <TransactionForm
                accounts={accounts}
                categories={categories}
                onDone={() => setOpen(false)}
                pending={pending}
                start={start}
                action={createTransaction}
              />
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {recurring.length > 0 ? (
        <div className="rounded-xl border border-border/60 bg-muted/10 p-4">
          <p className="text-sm font-medium">Likely recurring</p>
          <p className="text-muted-foreground mt-1 text-xs">
            Grouped by similar amount and label (3+ occurrences). Mark transactions as recurring when you confirm.
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {recurring.slice(0, 8).map((r) => (
              <li key={r.key}>
                <Badge variant="secondary" className="font-normal">
                  {r.merchant ?? r.key} · {formatMoney(r.avgAmountCents)} ×{r.count}
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="rounded-xl border border-border/60">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Description</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="w-[52px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {transactions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="text-muted-foreground h-24 text-center text-sm">
                  No activity yet. Import a CSV or add a row manually.
                </TableCell>
              </TableRow>
            ) : (
              transactions.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="whitespace-nowrap tabular-nums text-sm">
                    {t.occurred_on}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-0.5">
                      <span className="font-medium">{t.description || "—"}</span>
                      {t.merchant ? (
                        <span className="text-muted-foreground text-xs">{t.merchant}</span>
                      ) : null}
                      {t.is_recurring ? (
                        <Badge variant="outline" className="mt-1 w-fit text-[10px]">
                          Recurring
                        </Badge>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell
                    className={`text-right tabular-nums font-medium ${
                      t.amount_cents >= 0 ? "text-emerald-700 dark:text-emerald-400" : ""
                    }`}
                  >
                    {formatMoney(t.amount_cents, { signDisplay: "always" })}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="size-8">
                          <MoreHorizontal className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setEdit(t)}>
                          <Pencil className="mr-2 size-4" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onClick={() => {
                            if (!confirm("Delete this transaction?")) return;
                            start(async () => {
                              const r = await deleteTransaction(t.id);
                              if ("error" in r && r.error) toast.error(r.error);
                              else toast.success("Deleted");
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
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit transaction</DialogTitle>
          </DialogHeader>
          {edit ? (
            <TransactionForm
              accounts={accounts}
              categories={categories}
              transaction={edit}
              onDone={() => setEdit(null)}
              pending={pending}
              start={start}
              action={(fd) => updateTransaction(edit.id, fd)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
