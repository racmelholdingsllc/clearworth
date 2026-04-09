import { cn } from "@/lib/utils";

const maxClass = {
  /** Aligns with Command Center rhythm */
  standard: "max-w-[1100px]",
  wide: "max-w-6xl",
  narrow: "max-w-3xl",
} as const;

export function AppPageShell({
  children,
  maxWidth = "standard",
  className,
}: {
  children: React.ReactNode;
  maxWidth?: keyof typeof maxClass;
  className?: string;
}) {
  return (
    <div
      className={cn("bg-background min-h-full", className)}
    >
      <div
        className={cn(
          "mx-auto w-full px-4 py-8 md:px-8 md:py-10",
          maxClass[maxWidth]
        )}
      >
        {children}
      </div>
    </div>
  );
}
