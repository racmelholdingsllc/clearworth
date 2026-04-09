"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { importTransactionsCsv } from "@/actions/transactions";
import type { Account } from "@/types/database";
import {
  type CsvImportMapping,
  type ParsedCsvTable,
  parseCsvTable,
  parseTransactionsCsvWithMapping,
  suggestCsvImportMapping,
} from "@/lib/csv";
import { formatMoney } from "@/lib/format";
import { Button } from "@/components/ui/button";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";

const TYPE_NONE = "__none__";

function columnOptions(headers: string[]) {
  return headers.map((h, i) => ({
    value: String(i),
    label: h.trim() ? h : `Column ${i + 1}`,
  }));
}

export function CsvImportForm({
  accounts,
  defaultAccountId,
  open,
  onDone,
  pending,
  start,
}: {
  accounts: Account[];
  defaultAccountId: string;
  open: boolean;
  onDone: () => void;
  pending: boolean;
  start: (fn: () => void) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [accountId, setAccountId] = useState(defaultAccountId);
  const [text, setText] = useState("");
  const [table, setTable] = useState<ParsedCsvTable | null>(null);
  const [mapping, setMapping] = useState<CsvImportMapping>({
    dateIdx: -1,
    amountIdx: -1,
    descriptionIdx: 0,
    typeIdx: null,
  });

  useEffect(() => {
    if (!open) return;
    setText("");
    setTable(null);
    setMapping({
      dateIdx: -1,
      amountIdx: -1,
      descriptionIdx: 0,
      typeIdx: null,
    });
    setAccountId(defaultAccountId);
  }, [open, defaultAccountId]);

  function applyParsedCsv(raw: string) {
    const parsed = parseCsvTable(raw);
    if (!parsed.ok) {
      toast.error(parsed.error);
      setTable(null);
      return;
    }
    setTable(parsed.table);
    const suggested = suggestCsvImportMapping(parsed.table.headersNormalized);
    setMapping({
      dateIdx: suggested.dateIdx,
      amountIdx: suggested.amountIdx,
      descriptionIdx: suggested.descriptionIdx,
      typeIdx: suggested.typeIdx,
    });
    if (suggested.dateIdx < 0 || suggested.amountIdx < 0) {
      toast.message("Pick columns for date and amount", {
        description: "We could not guess every column from the header row.",
      });
    }
  }

  const duplicateColumns = useMemo(() => {
    const idxs = [
      mapping.dateIdx,
      mapping.amountIdx,
      mapping.descriptionIdx,
      mapping.typeIdx,
    ].filter((x): x is number => x != null && x >= 0);
    return new Set(idxs).size !== idxs.length;
  }, [mapping]);

  const previews = useMemo(() => {
    if (!table) return [];
    if (mapping.dateIdx < 0 || mapping.amountIdx < 0 || mapping.descriptionIdx < 0) {
      return [];
    }
    const slice = table.rows.slice(0, 6);
    return slice.map((row, i) => {
      const sub: ParsedCsvTable = { ...table, rows: [row] };
      const { rows, errors } = parseTransactionsCsvWithMapping(sub, mapping);
      return {
        index: i + 1,
        rawDate: row[mapping.dateIdx] ?? "",
        rawDesc: row[mapping.descriptionIdx] ?? "",
        rawAmt: row[mapping.amountIdx] ?? "",
        rawType: mapping.typeIdx != null ? (row[mapping.typeIdx] ?? "") : "",
        result: rows[0] ?? null,
        error: errors[0] ?? null,
      };
    });
  }, [table, mapping]);

  const columnCount = table?.headers.length ?? 0;

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>Target account</Label>
        <Select value={accountId} onValueChange={setAccountId}>
          <SelectTrigger>
            <SelectValue placeholder="Account" />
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

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor="csv">CSV text</Label>
          <div className="flex gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                const r = new FileReader();
                r.onload = () => {
                  const t = typeof r.result === "string" ? r.result : "";
                  setText(t);
                  applyParsedCsv(t);
                };
                r.readAsText(f);
              }}
            />
            <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
              Load file
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => applyParsedCsv(text)}
            >
              Parse & map
            </Button>
          </div>
        </div>
        <textarea
          id="csv"
          className="border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring max-h-[200px] min-h-[120px] w-full rounded-md border px-3 py-2 font-mono text-xs focus-visible:ring-2 focus-visible:outline-none"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste CSV (header row first)…"
          spellCheck={false}
        />
      </div>

      {table && columnCount > 0 ? (
        <div className="space-y-3 rounded-xl border border-border/60 bg-muted/20 p-4">
          <p className="text-sm font-medium">Match columns</p>
          <p className="text-muted-foreground text-xs leading-relaxed">
            Choose which column holds the date, description, and amount. For bank files with positive amounts only, map{" "}
            <span className="text-foreground font-medium">Debit / Credit</span> to apply the correct sign.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <MappingSelect
              label="Date"
              value={mapping.dateIdx}
              options={columnOptions(table.headers)}
              onChange={(v) => setMapping((m) => ({ ...m, dateIdx: Number.parseInt(v, 10) }))}
            />
            <MappingSelect
              label="Description"
              value={mapping.descriptionIdx}
              options={columnOptions(table.headers)}
              onChange={(v) =>
                setMapping((m) => ({ ...m, descriptionIdx: Number.parseInt(v, 10) }))
              }
            />
            <MappingSelect
              label="Amount"
              value={mapping.amountIdx}
              options={columnOptions(table.headers)}
              onChange={(v) => setMapping((m) => ({ ...m, amountIdx: Number.parseInt(v, 10) }))}
            />
            <div className="space-y-2">
              <Label>Debit / Credit (optional)</Label>
              <Select
                value={mapping.typeIdx == null ? TYPE_NONE : String(mapping.typeIdx)}
                onValueChange={(v) =>
                  setMapping((m) => ({
                    ...m,
                    typeIdx: v === TYPE_NONE ? null : Number.parseInt(v, 10),
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="None — amount is already signed" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={TYPE_NONE}>None — amount is signed (+ / −)</SelectItem>
                  {table.headers.map((h, i) => (
                    <SelectItem key={i} value={String(i)}>
                      {h.trim() || `Column ${i + 1}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {duplicateColumns ? (
            <p className="text-destructive text-xs">Two fields use the same column — choose distinct columns.</p>
          ) : null}
        </div>
      ) : null}

      {table && previews.length > 0 ? (
        <div className="space-y-2">
          <p className="text-sm font-medium">Preview</p>
          <ScrollArea className="max-h-[220px] rounded-md border border-border/60">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">#</TableHead>
                  <TableHead>Date →</TableHead>
                  <TableHead>Description →</TableHead>
                  <TableHead>Amount →</TableHead>
                  <TableHead className="text-right">Import as</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {previews.map((p) => (
                  <TableRow key={p.index}>
                    <TableCell className="text-muted-foreground">{p.index}</TableCell>
                    <TableCell className="max-w-[100px] truncate font-mono text-xs" title={p.rawDate}>
                      {p.rawDate}
                    </TableCell>
                    <TableCell className="max-w-[140px] truncate text-xs" title={p.rawDesc}>
                      {p.rawDesc}
                    </TableCell>
                    <TableCell className="font-mono text-xs whitespace-nowrap">
                      {p.rawType ? `${p.rawType} ` : ""}
                      {p.rawAmt}
                    </TableCell>
                    <TableCell className="text-right text-xs">
                      {p.error ? (
                        <span className="text-destructive">{p.error}</span>
                      ) : p.result ? (
                        <span className="tabular-nums">
                          {p.result.occurred_on} · {formatMoney(p.result.amount_cents, { signDisplay: "always" })}
                        </span>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </div>
      ) : null}

      <DialogFooter className="gap-2 sm:justify-between">
        <p className="text-muted-foreground mr-auto text-xs">
          {table ? `${table.rows.length} data row(s)` : ""}
        </p>
        <Button
          type="button"
          disabled={
            pending ||
            !accountId ||
            !table ||
            mapping.dateIdx < 0 ||
            mapping.amountIdx < 0 ||
            mapping.descriptionIdx < 0 ||
            duplicateColumns
          }
          onClick={() => {
            if (!table) return;
            const { rows, errors } = parseTransactionsCsvWithMapping(table, mapping);
            if (errors.length && rows.length === 0) {
              toast.error(errors[0] ?? "No valid rows");
              return;
            }
            if (errors.length) {
              toast.message(`${errors.length} row(s) will be skipped`, {
                description: errors.slice(0, 3).join("\n"),
              });
            }
            if (rows.length === 0) {
              toast.error("Nothing to import.");
              return;
            }
            start(async () => {
              const r = await importTransactionsCsv(accountId, rows);
              if (r.error) toast.error(r.error);
              else {
                toast.success(`Imported ${r.inserted} transaction(s).`);
                onDone();
              }
            });
          }}
        >
          {pending ? "Importing…" : "Import"}
        </Button>
      </DialogFooter>
    </div>
  );
}

function MappingSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: number;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Select
        value={value >= 0 ? String(value) : undefined}
        onValueChange={onChange}
      >
        <SelectTrigger>
          <SelectValue placeholder={`Select ${label.toLowerCase()} column`} />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
