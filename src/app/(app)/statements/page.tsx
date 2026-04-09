import { StatementsPanel } from "@/components/statements/statements-panel";
import { AppPageShell } from "@/components/layout/app-page-shell";
import { PageHeader } from "@/components/layout/page-header";
import { createClient } from "@/lib/supabase/server";

export default async function StatementsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("document_uploads")
    .select("*, parsed_statement_items(*)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    return (
      <AppPageShell>
        <PageHeader
          eyebrow="Documents"
          title="Statements"
          description="Secure uploads, processing status, and parsed rows."
        />
        <div className="border-destructive/30 bg-destructive/5 text-destructive rounded-2xl border px-4 py-6 text-sm">
          Could not load documents: {error.message}
        </div>
      </AppPageShell>
    );
  }

  return (
    <AppPageShell>
      <PageHeader
        eyebrow="Documents"
        title="Statements"
        description="Secure uploads, processing status, and parsed rows. Wire your preferred extraction service into the server action when you are ready."
      />
      <StatementsPanel userId={user.id} documents={data ?? []} />
    </AppPageShell>
  );
}
