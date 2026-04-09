"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { createAsset, deleteAsset } from "@/actions/assets";
import type { Account, Asset, AssetType, Debt } from "@/types/database";
import { formatMoney, parseMoneyInput } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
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

const ASSET_LABELS: Record<AssetType, string> = {
  real_estate: "Real estate",
  vehicle: "Vehicle",
  cash_and_equivalents: "Cash / equivalents",
  savings_goal: "Savings bucket",
  investment: "Investment",
  other: "Other",
};

const ASSET_TYPES = Object.keys(ASSET_LABELS) as AssetType[];

function displayValueCents(a: Asset, accounts: Account[]): number {
  if (a.linked_account_id) {
    const acc = accounts.find((x) => x.id === a.linked_account_id);
    return acc?.balance_cents ?? 0;
  }
  return a.estimated_value_cents;
}

export function AssetsPanel({
  assets,
  accounts,
  debts,
}: {
  assets: Asset[];
  accounts: Account[];
  debts: Debt[];
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [assetType, setAssetType] = useState<AssetType>("other");
  const [valueStr, setValueStr] = useState("");
  const [valuationMethod, setValuationMethod] = useState("user_provided");
  const [linkDebt, setLinkDebt] = useState("__none__");
  const [linkAcc, setLinkAcc] = useState("__none__");

  function resetForm() {
    setName("");
    setAssetType("other");
    setValueStr("");
    setValuationMethod("user_provided");
    setLinkDebt("__none__");
    setLinkAcc("__none__");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm">
          {assets.length} asset record{assets.length === 1 ? "" : "s"} · values separate from liability balances
        </p>
        <Dialog
          open={open}
          onOpenChange={(v) => {
            setOpen(v);
            if (!v) resetForm();
          }}
        >
          <DialogTrigger asChild>
            <Button size="sm" className="gap-1">
              <Plus className="size-4" />
              Add asset
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>New asset</DialogTitle>
              <DialogDescription>
                Track home and vehicle market estimates here; loans stay under Liabilities. Link an account to
                mirror a savings bucket without double-counting its balance in the “manual” column.
              </DialogDescription>
            </DialogHeader>
            <form
              className="space-y-4"
              action={(fd) => {
                const cents = parseMoneyInput(valueStr);
                if (!name.trim()) {
                  toast.error("Name is required");
                  return;
                }
                if (linkAcc === "__none__" && (cents === null || cents < 0)) {
                  toast.error("Enter a valid estimated value, or link an account.");
                  return;
                }
                fd.set("name", name.trim());
                fd.set("asset_type", assetType);
                fd.set(
                  "estimated_value_cents",
                  String(linkAcc !== "__none__" ? 0 : (cents ?? 0))
                );
                fd.set("valuation_method", valuationMethod);
                fd.set("linked_liability_id", linkDebt === "__none__" ? "" : linkDebt);
                fd.set("linked_account_id", linkAcc === "__none__" ? "" : linkAcc);
                fd.set("notes", "");
                fd.set("is_estimated", "true");
                fd.set("needs_confirmation", "false");
                start(async () => {
                  const r = await createAsset(fd);
                  if ("error" in r && r.error) toast.error(r.error);
                  else {
                    toast.success("Asset added");
                    setOpen(false);
                    resetForm();
                  }
                });
              }}
            >
              <div className="space-y-2">
                <Label htmlFor="aname">Name</Label>
                <Input id="aname" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label>Type</Label>
                <Select value={assetType} onValueChange={(v) => setAssetType(v as AssetType)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ASSET_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {ASSET_LABELS[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Estimated value (USD)</Label>
                <Input
                  inputMode="decimal"
                  value={valueStr}
                  onChange={(e) => setValueStr(e.target.value)}
                  placeholder="0.00"
                  disabled={linkAcc !== "__none__"}
                />
                <p className="text-muted-foreground text-xs">
                  Leave at 0 when linking an account — the live balance is used for display.
                </p>
              </div>
              <div className="space-y-2">
                <Label>Valuation method</Label>
                <Input
                  value={valuationMethod}
                  onChange={(e) => setValuationMethod(e.target.value)}
                  placeholder="user_provided"
                />
              </div>
              <div className="space-y-2">
                <Label>Linked liability (optional)</Label>
                <Select value={linkDebt} onValueChange={setLinkDebt}>
                  <SelectTrigger>
                    <SelectValue />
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
              <div className="space-y-2">
                <Label>Linked account (optional)</Label>
                <Select value={linkAcc} onValueChange={setLinkAcc}>
                  <SelectTrigger>
                    <SelectValue />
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
              <DialogFooter>
                <Button type="submit" disabled={pending}>
                  {pending ? "Saving…" : "Create"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="rounded-xl border border-border/60">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Asset</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Value shown</TableHead>
              <TableHead className="w-[52px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {assets.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="text-muted-foreground h-24 text-center text-sm">
                  No separate asset valuations yet. Starter seed adds home, vehicles, and linked savings buckets.
                </TableCell>
              </TableRow>
            ) : (
              assets.map((a) => (
                <TableRow key={a.id}>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <span className="font-medium">{a.name}</span>
                      <div className="flex flex-wrap gap-1">
                        {a.needs_confirmation ? (
                          <Badge variant="outline" className="text-[10px] font-normal">
                            Needs confirmation
                          </Badge>
                        ) : null}
                        {a.is_estimated ? (
                          <Badge variant="secondary" className="text-[10px] font-normal">
                            Estimated
                          </Badge>
                        ) : null}
                        {a.linked_account_id ? (
                          <Badge variant="outline" className="text-[10px] font-normal">
                            Linked account
                          </Badge>
                        ) : null}
                      </div>
                      {a.notes ? (
                        <span className="text-muted-foreground max-w-md text-xs">{a.notes}</span>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">{ASSET_LABELS[a.asset_type]}</TableCell>
                  <TableCell className="text-right text-sm font-medium tabular-nums">
                    {formatMoney(displayValueCents(a, accounts))}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="size-8">
                          <MoreHorizontal className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onClick={() => {
                            if (!confirm(`Delete asset “${a.name}”?`)) return;
                            start(async () => {
                              const r = await deleteAsset(a.id);
                              if ("error" in r && r.error) toast.error(r.error);
                              else toast.success("Removed");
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
    </div>
  );
}
