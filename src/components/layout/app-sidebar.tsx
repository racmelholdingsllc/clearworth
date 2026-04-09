"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Brain,
  CreditCard,
  FileStack,
  Gauge,
  Landmark,
  LogOut,
  CalendarClock,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { createClient } from "@/lib/supabase/client";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";

const nav = [
  { href: "/dashboard", label: "Command Center", icon: Gauge },
  { href: "/accounts", label: "Accounts", icon: Landmark },
  { href: "/cash-flow", label: "Cash Flow", icon: CalendarClock },
  { href: "/activity", label: "Activity", icon: Activity },
  { href: "/liabilities", label: "Liabilities", icon: CreditCard },
  { href: "/worth", label: "Worth Tracker", icon: TrendingUp },
  { href: "/statements", label: "Statements", icon: FileStack },
  { href: "/advisor", label: "Advisor", icon: Brain },
];

export function AppSidebar() {
  const pathname = usePathname();

  async function signOut() {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {
      // Missing env or network — still return to login.
    }
    window.location.href = "/login";
  }

  return (
    <Sidebar collapsible="icon" className="border-border/60">
      <SidebarHeader className="border-border/50 border-b bg-sidebar px-4 py-5">
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 font-semibold tracking-tight transition-opacity hover:opacity-90"
        >
          <span className="flex size-11 items-center justify-center rounded-2xl bg-chart-1/15 text-primary">
            <Wallet className="size-5" aria-hidden />
          </span>
          <span className="group-data-[collapsible=icon]:hidden text-[15px]">ClearWorth</span>
        </Link>
        <p className="text-muted-foreground mt-2 text-[11px] font-medium uppercase tracking-wide group-data-[collapsible=icon]:hidden">
          Financial OS
        </p>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-muted-foreground/90 text-[11px] font-semibold uppercase tracking-[0.12em]">
            Navigate
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {nav.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton asChild isActive={active} tooltip={item.label}>
                      <Link href={item.href}>
                        <Icon />
                        <span>{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-border/50 border-t bg-sidebar/80 space-y-1 p-2">
        <ThemeToggle />
        <Button
          variant="ghost"
          className="text-muted-foreground hover:text-foreground w-full justify-start gap-2 rounded-2xl"
          onClick={() => void signOut()}
        >
          <LogOut className="size-4" />
          Sign out
        </Button>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
