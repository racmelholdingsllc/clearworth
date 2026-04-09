"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="text-muted-foreground w-full justify-start gap-2 rounded-2xl"
        disabled
      >
        <Sun className="size-4 opacity-40" aria-hidden />
        <span className="group-data-[collapsible=icon]:hidden">Appearance</span>
      </Button>
    );
  }

  const isDark = resolvedTheme === "dark";

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="text-muted-foreground hover:text-foreground w-full justify-start gap-2 rounded-2xl"
      onClick={() => setTheme(isDark ? "light" : "dark")}
    >
      {isDark ? (
        <>
          <Sun className="size-4" aria-hidden />
          <span className="group-data-[collapsible=icon]:hidden">Light mode</span>
        </>
      ) : (
        <>
          <Moon className="size-4" aria-hidden />
          <span className="group-data-[collapsible=icon]:hidden">Dark mode</span>
        </>
      )}
    </Button>
  );
}
