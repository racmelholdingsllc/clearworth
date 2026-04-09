"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import {
  createTransaction,
  deleteTransaction,
  updateTransaction,
} from "@/actions/transactions";
import type { Account, Category, Transaction } from "@/types/database";
import { formatMoney } from "@/lib/format";
import { TransactionForm } from "@/components/activity/transaction-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function AccountTransactionsPanel({
  account,
  transactions,
  allAccounts,
  categories,
}: {
  account: Account;
  transactions: Transaction[];
  allAccounts: Account[];
  categories: Category[];
}) {
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Transaction | null>(null);
  const [pending, start] = useTransition();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm">
          {transactions.length} transaction{transactions.length === 1 ? "" : "s"} in this account
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/activity">All activity</Link>
          </Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className="gap-1">
                <Plus className="size-4" />
                Add transaction
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>New transaction</DialogTitle>
              </DialogHeader>
              <TransactionForm
                accounts={allAccounts}
                categories={categories}
                lockAccountId={account.id}
                onDone={() => setOpen(false)}
                pending={pending}
                start={start}
                action={createTransaction}
              />
            </DialogContent>
          </Dialog>
        </div>
      </div>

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
                  No transactions in this bucket yet. Add one or import from Activity.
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
              accounts={allAccounts}
              categories={categories}
              transaction={edit}
              lockAccountId={account.id}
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
