const USD = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatMoney(
  cents: number,
  options?: { currency?: string; signDisplay?: "auto" | "always" | "exceptZero" | "negative" }
): string {
  const currency = options?.currency ?? "USD";
  if (currency !== "USD") {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      signDisplay: options?.signDisplay,
    }).format(cents / 100);
  }
  if (options?.signDisplay) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      signDisplay: options.signDisplay,
    }).format(cents / 100);
  }
  return USD.format(cents / 100);
}

export function parseMoneyInput(value: string): number | null {
  const cleaned = value.replace(/[^0-9.-]/g, "");
  if (cleaned === "" || cleaned === "-" || cleaned === ".") return null;
  const n = Number.parseFloat(cleaned);
  if (Number.isNaN(n)) return null;
  return Math.round(n * 100);
}
