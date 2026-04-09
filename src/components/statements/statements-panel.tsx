"use client";

import { useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import {
  deleteDocumentUpload,
  processDocumentUpload,
  registerDocumentUpload,
} from "@/actions/documents";
import type { DocumentUpload, ParsedStatementItem } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Upload, Trash2, Play } from "lucide-react";

export type DocRow = DocumentUpload & {
  parsed_statement_items?: ParsedStatementItem[] | null;
};

export function StatementsPanel({
  userId,
  documents,
}: {
  userId: string;
  documents: DocRow[];
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();

  async function onFile(file: File) {
    const supabase = createClient();
    const path = `${userId}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]+/g, "_")}`;

    const { error: upErr } = await supabase.storage.from("statements").upload(path, file, {
      cacheControl: "3600",
      upsert: false,
    });
    if (upErr) {
      toast.error(upErr.message);
      return;
    }

    const reg = await registerDocumentUpload({
      storagePath: path,
      originalFilename: file.name,
      mimeType: file.type || "application/octet-stream",
    });
    if ("error" in reg && reg.error) {
      toast.error(reg.error);
      return;
    }

    toast.success("Upload registered.");
    router.refresh();
  }

  return (
    <div className="space-y-8">
      <Card className="border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle>Upload statements</CardTitle>
          <CardDescription>
            PDF or CSV files go to your private Supabase bucket. Use Process to run the demo extraction pipeline.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.csv,application/pdf,text/csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void onFile(f);
            }}
          />
          <Button
            type="button"
            variant="secondary"
            className="gap-2"
            onClick={() => inputRef.current?.click()}
          >
            <Upload className="size-4" />
            Choose file
          </Button>
          <p className="text-muted-foreground text-xs">
            Replace the demo <code className="text-[11px]">processDocumentUpload</code> action with OCR or a document
            AI service for production-grade extraction.
          </p>
        </CardContent>
      </Card>

      <div className="rounded-xl border border-border/60">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>File</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Updated</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {documents.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="text-muted-foreground h-24 text-center text-sm">
                  No uploads yet.
                </TableCell>
              </TableRow>
            ) : (
              documents.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="max-w-[200px] truncate font-medium">
                    {d.original_filename}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={d.status} message={d.error_message} />
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm tabular-nums">
                    {new Date(d.updated_at).toLocaleString()}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      {(d.status === "pending" || d.status === "failed") && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="gap-1"
                          disabled={pending}
                          onClick={() => {
                            start(async () => {
                              const r = await processDocumentUpload(d.id);
                              if ("error" in r && r.error) toast.error(r.error);
                              else {
                                toast.success("Processing complete.");
                                router.refresh();
                              }
                            });
                          }}
                        >
                          <Play className="size-3" />
                          Process
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="text-destructive"
                        onClick={() => {
                          if (!confirm("Delete this upload and storage object?")) return;
                          start(async () => {
                            const r = await deleteDocumentUpload(d.id);
                            if ("error" in r && r.error) toast.error(r.error);
                            else {
                              toast.success("Removed");
                              router.refresh();
                            }
                          });
                        }}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {documents.some((d) => (d.parsed_statement_items?.length ?? 0) > 0) ? (
        <Card className="border-border/60 shadow-sm">
          <CardHeader>
            <CardTitle>Parsed items</CardTitle>
            <CardDescription>Structured fields from the latest pipeline run.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {documents.map((d) => {
              const items = d.parsed_statement_items ?? [];
              if (items.length === 0) return null;
              return (
                <div key={d.id}>
                  <p className="text-sm font-medium">{d.original_filename}</p>
                  <ul className="mt-2 space-y-2 text-sm">
                    {items.map((p) => (
                      <li
                        key={p.id}
                        className="border-border/50 rounded-lg border bg-muted/10 px-3 py-2"
                      >
                        <span className="text-primary text-xs font-medium uppercase">
                          {p.item_type}
                        </span>
                        <p className="mt-1 font-mono text-xs break-all">
                          {JSON.stringify(p.parsed_data)}
                        </p>
                        {p.confidence != null ? (
                          <p className="text-muted-foreground mt-1 text-xs">
                            Confidence {(Number(p.confidence) * 100).toFixed(1)}%
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

function StatusBadge({
  status,
  message,
}: {
  status: DocumentUpload["status"];
  message: string | null;
}) {
  const variant =
    status === "completed" ? "default" : status === "failed" ? "destructive" : "secondary";
  return (
    <div className="flex flex-col items-start gap-1">
      <Badge variant={variant}>{status}</Badge>
      {message ? <span className="text-destructive max-w-xs text-xs">{message}</span> : null}
    </div>
  );
}
