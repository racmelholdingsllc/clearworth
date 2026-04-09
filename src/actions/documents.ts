"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function registerDocumentUpload(input: {
  storagePath: string;
  originalFilename: string;
  mimeType: string;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" as const };

  const { data, error } = await supabase
    .from("document_uploads")
    .insert({
      user_id: user.id,
      storage_path: input.storagePath,
      original_filename: input.originalFilename,
      mime_type: input.mimeType,
      status: "pending",
    })
    .select("id")
    .single();

  if (error) return { error: error.message };
  revalidatePath("/statements");
  return { id: data.id as string };
}

/**
 * Simulated extraction pipeline: marks processing → completed and inserts sample parsed rows.
 * Replace with OCR / vendor parsing in production.
 */
export async function processDocumentUpload(documentId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" as const };

  const { data: doc, error: fetchErr } = await supabase
    .from("document_uploads")
    .select("*")
    .eq("id", documentId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchErr || !doc) return { error: "Document not found" };

  await supabase
    .from("document_uploads")
    .update({ status: "processing", error_message: null })
    .eq("id", documentId);

  const lower = doc.original_filename.toLowerCase();
  const parsedItems: {
    document_upload_id: string;
    user_id: string;
    item_type: "balance" | "due_date" | "transaction";
    raw_text: string | null;
    parsed_data: Record<string, unknown>;
    confidence: number;
  }[] = [
    {
      document_upload_id: documentId,
      user_id: user.id,
      item_type: "balance",
      raw_text: "Statement closing balance (simulated)",
      parsed_data: {
        amount_cents: lower.includes("card") ? 184220 : 452100,
        currency: "USD",
      },
      confidence: 0.72,
    },
    {
      document_upload_id: documentId,
      user_id: user.id,
      item_type: "due_date",
      raw_text: "Payment due (simulated)",
      parsed_data: { due_date: new Date().toISOString().slice(0, 10) },
      confidence: 0.65,
    },
    {
      document_upload_id: documentId,
      user_id: user.id,
      item_type: "transaction",
      raw_text: "GROCERY MKT — simulated line",
      parsed_data: {
        amount_cents: -8734,
        occurred_on: new Date().toISOString().slice(0, 10),
        description: "Grocery (simulated)",
      },
      confidence: 0.58,
    },
  ];

  const { error: insErr } = await supabase.from("parsed_statement_items").insert(parsedItems);
  if (insErr) {
    await supabase
      .from("document_uploads")
      .update({ status: "failed", error_message: insErr.message })
      .eq("id", documentId);
    return { error: insErr.message };
  }

  await supabase
    .from("document_uploads")
    .update({ status: "completed" })
    .eq("id", documentId);

  revalidatePath("/statements");
  return { success: true as const };
}

export async function deleteDocumentUpload(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" as const };

  const { data: doc } = await supabase
    .from("document_uploads")
    .select("storage_path")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!doc) return { error: "Not found" };

  await supabase.storage.from("statements").remove([doc.storage_path]);

  const { error } = await supabase
    .from("document_uploads")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return { error: error.message };
  revalidatePath("/statements");
  return { success: true as const };
}
