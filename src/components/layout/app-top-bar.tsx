"use client";

import { usePathname } from "next/navigation";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

function sectionTitle(pathname: string): string {
  if (pathname === "/dashboard") return "Command Center";
  if (pathname.startsWith("/accounts/") && pathname !== "/accounts") return "Account";
  if (pathname.startsWith("/accounts")) return "Accounts";
  if (pathname.startsWith("/activity")) return "Activity";
  if (pathname.startsWith("/liabilities")) return "Liabilities";
  if (pathname.startsWith("/worth")) return "Worth Tracker";
  if (pathname.startsWith("/statements")) return "Statements";
  if (pathname.startsWith("/advisor")) return "Advisor";
  return "ClearWorth";
}

export function AppTopBar() {
  const pathname = usePathname();
  const title = sectionTitle(pathname ?? "");

  return (
    <header
      className={cn(
        "border-border/60 bg-background/90 supports-[backdrop-filter]:bg-background/75 sticky top-0 z-10 flex h-14 items-center gap-3 border-b px-4 backdrop-blur-md"
      )}
    >
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="hidden h-6 sm:block" />
      <div className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-baseline sm:gap-2">
        <span className="font-heading text-foreground truncate text-[15px] font-semibold tracking-tight">{title}</span>
        <span className="text-muted-foreground hidden font-sans text-xs font-normal sm:inline">· ClearWorth</span>
      </div>
    </header>
  );
}
