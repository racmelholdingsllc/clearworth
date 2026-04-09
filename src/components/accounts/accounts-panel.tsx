"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChevronRight, Landmark, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { createAccount, deleteAccount, updateAccount } from "@/actions/accounts";
import type { Account, AccountType } from "@/types/database";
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
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

const TYPE_LABELS: Record<AccountType, string> = {
  checking: "Checking",
  savings: "Savings",
  investment: "Investment",
  retirement: "Retirement",
  crypto: "Crypto",
  credit_card: "Credit card",
  other: "Other",
};

const TYPES = Object.keys(TYPE_LABELS) as AccountType[];

export function AccountsPanel({ accounts }: { accounts: Account[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Account | null>(null);
  const [pending, start] = useTransition();

  const defaultType = useMemo<AccountType>(() => "checking", []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm">
          {accounts.length} linked account{accounts.length === 1 ? "" : "s"}
        </p>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-1">
              <Plus className="size-4" />
              Add account
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>New account</DialogTitle>
              <DialogDescription>Balances are stored in USD cents for precision.</DialogDescription>
            </DialogHeader>
            <AccountForm
              onDone={() => setOpen(false)}
              pending={pending}
              start={start}
              defaultType={defaultType}
              action={createAccount}
            />
          </DialogContent>
        </Dialog>
      </div>

      {accounts.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-border/70 bg-muted/10 px-4 py-16 text-center">
          <div className="bg-muted text-muted-foreground mb-4 flex size-12 items-center justify-center rounded-2xl">
            <Landmark className="size-6" strokeWidth={1.5} aria-hidden />
          </div>
          <p className="text-foreground text-sm font-medium">No accounts yet</p>
          <p className="text-muted-foreground mx-auto mt-2 max-w-sm text-sm leading-relaxed">
            Add your first cash or investment bucket — balances flow into net worth and Command Center automatically.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {accounts.map((a) => (
            <Card
              key={a.id}
              role="link"
              tabIndex={0}
              aria-label={`Open ${a.name} transactions`}
              onClick={() => router.push(`/accounts/${a.id}`)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  router.push(`/accounts/${a.id}`);
                }
              }}
              className="cw-card-hover cursor-pointer focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none"
            >
              <CardContent className="flex items-stretch gap-3 p-5">
                <div className="min-w-0 flex-1 text-left">
                  <p className="font-semibold leading-tight tracking-tight">{a.name}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <p className="text-muted-foreground text-xs">
                      {a.institution ?? "—"} · {TYPE_LABELS[a.type]}
                    </p>
                    {a.needs_confirmation ? (
                      <Badge variant="outline" className="text-[10px] font-normal">
                        Needs confirmation
                      </Badge>
                    ) : null}
                    {a.is_seed_estimated ? (
                      <Badge variant="secondary" className="text-[10px] font-normal">
                        Demo estimate
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mt-3 text-xl font-semibold tabular-nums tracking-tight">
                    {formatMoney(a.balance_cents)}
                  </p>
                  <p className="text-primary mt-2 inline-flex items-center gap-1 text-xs font-medium">
                    Open transactions
                    <ChevronRight className="size-3.5" aria-hidden />
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end justify-start">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        onClick={(e) => e.stopPropagation()}
                        onPointerDown={(e) => e.stopPropagation()}
                      >
                        <MoreHorizontal className="size-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          router.push(`/accounts/${a.id}`);
                        }}
                      >
                        <ChevronRight className="mr-2 size-4" />
                        View transactions
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          setEdit(a);
                        }}
                      >
                        <Pencil className="mr-2 size-4" />
                        Edit account
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!confirm(`Remove “${a.name}”?`)) return;
                          start(async () => {
                            const r = await deleteAccount(a.id);
                            if ("error" in r && r.error) toast.error(r.error);
                            else toast.success("Account removed");
                          });
                        }}
                      >
                        <Trash2 className="mr-2 size-4" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!edit} onOpenChange={(v) => !v && setEdit(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit account</DialogTitle>
            <DialogDescription>Update balances as you reconcile.</DialogDescription>
          </DialogHeader>
          {edit ? (
            <AccountForm
              account={edit}
              onDone={() => setEdit(null)}
              pending={pending}
              start={start}
              defaultType={edit.type}
              action={(fd) => updateAccount(edit.id, fd)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AccountForm({
  account,
  onDone,
  pending,
  start,
  defaultType,
  action,
}: {
  account?: Account;
  onDone: () => void;
  pending: boolean;
  start: (fn: () => void) => void;
  defaultType: AccountType;
  action: (fd: FormData) => Promise<{ error?: string; success?: boolean }>;
}) {
  const [balanceText, setBalanceText] = useState(
    account ? (account.balance_cents / 100).toFixed(2) : ""
  );
  const [type, setType] = useState<AccountType>(account?.type ?? defaultType);

  return (
    <form
      className="space-y-4"
      action={(fd) => {
        const cents = parseMoneyInput(balanceText);
        if (cents === null) {
          toast.error("Enter a valid balance.");
          return;
        }
        fd.set("balance_cents", String(cents));
        fd.set("type", type);
        start(async () => {
          const r = await action(fd);
          if ("error" in r && r.error) {
            toast.error(r.error);
            return;
          }
          toast.success(account ? "Account updated" : "Account created");
          onDone();
        });
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="name">Name</Label>
        <Input
          id="name"
          name="name"
          required
          defaultValue={account?.name}
          placeholder="Primary checking"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="institution">Institution</Label>
        <Input
          id="institution"
          name="institution"
          defaultValue={account?.institution ?? ""}
          placeholder="Bank or broker"
        />
      </div>
      <div className="space-y-2">
        <Label>Type</Label>
        <Select value={type} onValueChange={(v) => setType(v as AccountType)}>
          <SelectTrigger>
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            {TYPES.map((t) => (
              <SelectItem key={t} value={t}>
                {TYPE_LABELS[t]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="balance">Balance (USD)</Label>
        <Input
          id="balance"
          inputMode="decimal"
          value={balanceText}
          onChange={(e) => setBalanceText(e.target.value)}
          placeholder="0.00"
          required
        />
      </div>
      <DialogFooter className="gap-2 sm:gap-0">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : account ? "Save changes" : "Create"}
        </Button>
      </DialogFooter>
    </form>
  );
}
