import type { Account, Asset, Debt } from "@/types/database";

export type NetWorthBreakdown = {
  /** Checking, savings, investment, retirement, crypto, other — excludes credit card accounts. */
  accountBalancesCents: number;
  /** Manual valuations (home, vehicles) not double-counted with linked accounts. */
  manualAssetCents: number;
  /** Sum shown for linked-account asset rows (already included in account balances). */
  linkedAssetMirrorCents: number;
  totalAssetsCents: number;
  totalLiabilitiesCents: number;
  netWorthCents: number;
  cashAndSavingsCents: number;
  homeEquityCents: number | null;
  vehicleEquityCents: number;
};

function isDebtActive(d: Debt): boolean {
  const s = (d.status ?? "active").toLowerCase();
  return s !== "paid_off";
}

export function computeNetWorthBreakdown(
  accounts: Account[],
  debts: Debt[],
  assets: Asset[]
): NetWorthBreakdown {
  const activeDebts = debts.filter(isDebtActive);
  const debtById = new Map(activeDebts.map((d) => [d.id, d]));

  const accountBalancesCents = accounts
    .filter((a) => a.type !== "credit_card")
    .reduce((s, a) => s + a.balance_cents, 0);

  let manualAssetCents = 0;
  let linkedAssetMirrorCents = 0;
  for (const ast of assets) {
    if (ast.linked_account_id) {
      const acc = accounts.find((x) => x.id === ast.linked_account_id);
      linkedAssetMirrorCents += acc?.balance_cents ?? 0;
      continue;
    }
    manualAssetCents += ast.estimated_value_cents;
  }

  const totalAssetsCents = accountBalancesCents + manualAssetCents;
  const totalLiabilitiesCents = activeDebts.reduce((s, d) => s + d.balance_cents, 0);
  const netWorthCents = totalAssetsCents - totalLiabilitiesCents;

  const cashAndSavingsCents = accounts
    .filter((a) => a.type === "checking" || a.type === "savings")
    .reduce((s, a) => s + a.balance_cents, 0);

  let homeEquityCents: number | null = null;
  const primary = assets.find((a) => a.asset_type === "real_estate");
  if (primary?.linked_liability_id) {
    const mort = debtById.get(primary.linked_liability_id);
    if (mort) {
      homeEquityCents = primary.estimated_value_cents - mort.balance_cents;
    }
  }

  let vehicleEquityCents = 0;
  for (const ast of assets) {
    if (ast.asset_type !== "vehicle") continue;
    const loan = ast.linked_liability_id ? debtById.get(ast.linked_liability_id) : undefined;
    vehicleEquityCents += ast.estimated_value_cents - (loan?.balance_cents ?? 0);
  }

  return {
    accountBalancesCents,
    manualAssetCents,
    linkedAssetMirrorCents,
    totalAssetsCents,
    totalLiabilitiesCents,
    netWorthCents,
    cashAndSavingsCents,
    homeEquityCents,
    vehicleEquityCents,
  };
}
