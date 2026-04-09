"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { Account, Category, Transaction } from "@/types/database";
import { parseMoneyInput } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function TransactionForm({
  accounts,
  categories,
  transaction,
  lockAccountId,
  onDone,
  pending,
  start,
  action,
}: {
  accounts: Account[];
  categories: Category[];
  transaction?: Transaction;
  /** When set, transactions are always created/edited for this account (no account picker). */
  lockAccountId?: string;
  onDone: () => void;
  pending: boolean;
  start: (fn: () => void) => void;
  action: (fd: FormData) => Promise<{ error?: string; success?: boolean }>;
}) {
  const [accountId, setAccountId] = useState(
    lockAccountId ?? transaction?.account_id ?? accounts[0]?.id ?? ""
  );
  const [categoryId, setCategoryId] = useState(transaction?.category_id ?? "");
  const [amountText, setAmountText] = useState(
    transaction ? (transaction.amount_cents / 100).toFixed(2) : ""
  );
  const [recurring, setRecurring] = useState(transaction?.is_recurring ?? false);

  const effectiveAccountId = lockAccountId ?? accountId;

  return (
    <form
      className="space-y-4"
      action={(fd) => {
        const cents = parseMoneyInput(amountText);
        if (cents === null) {
          toast.error("Invalid amount.");
          return;
        }
        fd.set("account_id", effectiveAccountId);
        fd.set("category_id", categoryId || "");
        fd.set("amount_cents", String(cents));
        if (recurring) fd.set("is_recurring", "on");
        start(async () => {
          const r = await action(fd);
          if ("error" in r && r.error) toast.error(r.error);
          else {
            toast.success(transaction ? "Updated" : "Created");
            onDone();
          }
        });
      }}
    >
      {!lockAccountId ? (
        <div className="space-y-2">
          <Label>Account</Label>
          <Select value={accountId} onValueChange={setAccountId}>
            <SelectTrigger>
              <SelectValue />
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
      <div className="space-y-2">
        <Label>Category</Label>
        <Select
          value={categoryId || "none"}
          onValueChange={(v) => setCategoryId(v === "none" ? "" : v)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Uncategorized" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Uncategorized</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="amt">Amount (USD)</Label>
        <Input
          id="amt"
          inputMode="decimal"
          value={amountText}
          onChange={(e) => setAmountText(e.target.value)}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="desc">Description</Label>
        <Input
          id="desc"
          name="description"
          defaultValue={transaction?.description}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="merch">Merchant</Label>
        <Input id="merch" name="merchant" defaultValue={transaction?.merchant ?? ""} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="on">Date</Label>
        <Input
          id="on"
          name="occurred_on"
          type="date"
          required
          defaultValue={transaction?.occurred_on?.slice(0, 10) ?? ""}
        />
      </div>
      <div className="flex items-center gap-2">
        <Checkbox
          id="rec"
          checked={recurring}
          onCheckedChange={(v) => setRecurring(v === true)}
        />
        <Label htmlFor="rec" className="font-normal">
          Recurring
        </Label>
        {recurring ? <input type="hidden" name="is_recurring" value="on" /> : null}
      </div>
      <DialogFooter>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : transaction ? "Save" : "Create"}
        </Button>
      </DialogFooter>
    </form>
  );
}
