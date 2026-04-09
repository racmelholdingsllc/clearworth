import { formatMoney } from "@/lib/format";
import type { NetWorthSnapshot } from "@/types/database";

export function buildDashboardHeroSummary(input: {
  snapshots: NetWorthSnapshot[];
  flow: { inflow: number; outflow: number };
}): string {
  const { snapshots, flow } = input;
  const netCash = flow.inflow - flow.outflow;
  const hasFlow = flow.inflow > 0 || flow.outflow > 0;

  if (snapshots.length >= 2) {
    const latest = snapshots[snapshots.length - 1]!;
    const prior = snapshots[snapshots.length - 2]!;
    const delta = latest.net_worth_cents - prior.net_worth_cents;
    const nwUp = delta > 0;
    const nwDown = delta < 0;

    if (hasFlow && netCash < 0) {
      if (nwUp) {
        return `Net worth is up ${formatMoney(delta)} versus your prior snapshot, but monthly outflow is currently outpacing inflow.`;
      }
      if (nwDown) {
        return `Net worth is down ${formatMoney(-delta)} versus your prior snapshot, and monthly outflow is outpacing inflow.`;
      }
      return `Net worth is steady versus your prior snapshot, while monthly outflow is outpacing inflow.`;
    }

    if (hasFlow && netCash > 0) {
      if (nwUp) {
        return `Net worth is up ${formatMoney(delta)} versus your prior snapshot, and you're cash-flow positive this month.`;
      }
      if (nwDown) {
        return `Net worth dipped ${formatMoney(-delta)} versus your prior snapshot, though you're still cash-flow positive this month.`;
      }
      return `Net worth is steady versus your prior snapshot with balanced cash flow this month.`;
    }

    if (nwUp) {
      return `Net worth is up ${formatMoney(delta)} versus your prior snapshot.`;
    }
    if (nwDown) {
      return `Net worth is down ${formatMoney(-delta)} versus your prior snapshot.`;
    }
    return `Net worth is unchanged versus your prior snapshot.`;
  }

  if (hasFlow) {
    if (netCash < 0) {
      return `Monthly outflow is outpacing inflow — add snapshots in Worth Tracker to see net worth trend.`;
    }
    if (netCash > 0) {
      return `You're cash-flow positive this month. Record snapshots to track net worth over time.`;
    }
  }

  return "Add accounts, activity, and monthly snapshots to unlock a personalized read on your position.";
}

/** Label for chart header: change vs previous snapshot when available. */
export function netWorthSnapshotDeltaLabel(snapshots: NetWorthSnapshot[]): string | null {
  if (snapshots.length < 2) return null;
  const sorted = [...snapshots].sort((a, b) => a.snapshot_month.localeCompare(b.snapshot_month));
  const latest = sorted[sorted.length - 1]!;
  const prior = sorted[sorted.length - 2]!;
  const d = latest.net_worth_cents - prior.net_worth_cents;
  if (d === 0) return "Flat vs prior snapshot";
  const sign = d > 0 ? "+" : "";
  return `${sign}${formatMoney(d)} vs prior snapshot`;
}

/**
 * Trend chip for trajectory header: prefers ~30d window between snapshots when data allows,
 * otherwise falls back to vs prior snapshot.
 */
export function netWorthTrendStatLabel(snapshots: NetWorthSnapshot[]): string | null {
  if (snapshots.length < 2) return null;
  const sorted = [...snapshots].sort((a, b) => a.snapshot_month.localeCompare(b.snapshot_month));
  const latest = sorted[sorted.length - 1]!;
  const latestMs = Date.parse(`${latest.snapshot_month.slice(0, 10)}T12:00:00.000Z`);
  const cutoffMs = latestMs - 30 * 24 * 60 * 60 * 1000;
  let baseline: NetWorthSnapshot | undefined;
  for (let i = sorted.length - 2; i >= 0; i--) {
    const s = sorted[i]!;
    const t = Date.parse(`${s.snapshot_month.slice(0, 10)}T12:00:00.000Z`);
    if (t <= cutoffMs) {
      baseline = s;
      break;
    }
  }
  if (baseline) {
    const d = latest.net_worth_cents - baseline.net_worth_cents;
    if (d === 0) return "Flat over the last 30 days";
    const sign = d > 0 ? "+" : "";
    return `${sign}${formatMoney(d)} over last 30 days`;
  }
  return netWorthSnapshotDeltaLabel(snapshots);
}
