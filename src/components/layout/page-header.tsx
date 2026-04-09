import { cn } from "@/lib/utils";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between md:mb-10",
        className
      )}
    >
      <div className="max-w-2xl space-y-2">
        {eyebrow ? (
          <p className="text-primary/90 font-sans text-[11px] font-semibold uppercase tracking-[0.16em]">{eyebrow}</p>
        ) : null}
        <h1 className="font-heading text-foreground text-[1.65rem] font-bold tracking-tight text-balance md:text-[1.85rem] md:leading-snug">
          {title}
        </h1>
        {description ? (
          <p className="text-muted-foreground text-sm leading-relaxed md:text-[15px]">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">{actions}</div> : null}
    </div>
  );
}
