import { redirect } from "next/navigation";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { AppTopBar } from "@/components/layout/app-top-bar";
import { SeedReviewBanner } from "@/components/setup/seed-review-banner";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile } from "@/lib/supabase/ensure-profile";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let user: { id: string } | null = null;
  let seedReviewPending = false;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    user = data.user;
    if (user) {
      await ensureUserProfile(supabase);
      const { data: profile } = await supabase
        .from("profiles")
        .select("seed_review_pending")
        .eq("id", user.id)
        .maybeSingle();
      seedReviewPending = profile?.seed_review_pending === true;
    }
  } catch {
    redirect("/login?missing_env=1");
  }

  if (!user) {
    redirect("/login");
  }

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="bg-background">
        <AppTopBar />
        <SeedReviewBanner show={seedReviewPending} />
        <div className="flex min-h-[calc(100svh-3.5rem)] flex-1 flex-col">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
