import type { Debt } from "@/types/database";

/**
 * How the quoted annual rate maps to a monthly periodic rate on the balance.
 * - `us_nominal_monthly`: US standard for most fixed-rate mortgages — nominal APR ÷ 12 each month.
 * - `canadian_nominal_semi_annual`: Canadian posted rates — nominal compounded semi-annually → equivalent monthly.
 */
export type MortgageAccrualMode = "us_nominal_monthly" | "canadian_nominal_semi_annual";

/** Monthly interest rate as decimal (e.g. 0.003125 for 3.75% APR US monthly). */
export function periodicMonthlyRate(
  aprPercent: number,
  mode: MortgageAccrualMode = "us_nominal_monthly"
): number {
  if (aprPercent <= 0) return 0;
  const annual = aprPercent / 100;
  if (mode === "us_nominal_monthly") {
    return annual / 12;
  }
  return (1 + annual / 2) ** (1 / 6) - 1;
}

/** Legacy: same as US nominal monthly (credit cards, generic loans). */
function monthlyRate(aprPercent: number): number {
  return periodicMonthlyRate(aprPercent, "us_nominal_monthly");
}

/**
 * Fully amortizing level payment (principal + interest) over `termMonths`.
 * Matches standard fixed-rate mortgage P&I when rate and term match your note.
 */
export function levelPaymentCents(
  principalCents: number,
  aprPercent: number,
  termMonths: number,
  mode: MortgageAccrualMode = "us_nominal_monthly"
): number | null {
  if (principalCents <= 0 || termMonths <= 0) return null;
  const i = periodicMonthlyRate(aprPercent, mode);
  const P = principalCents / 100;
  if (i === 0) {
    return Math.ceil(principalCents / termMonths);
  }
  const factor = (1 + i) ** termMonths;
  if (!Number.isFinite(factor) || factor <= 1) return null;
  const payment = (P * i * factor) / (factor - 1);
  if (!Number.isFinite(payment) || payment <= 0) return null;
  return Math.round(payment * 100);
}

/** Whole months from today (UTC calendar) to maturity date (YYYY-MM-DD), minimum 1. */
export function remainingMonthsToMaturity(maturityDateIso: string | null | undefined): number | null {
  if (!maturityDateIso) return null;
  const end = new Date(maturityDateIso.slice(0, 10) + "T12:00:00.000Z");
  const start = new Date();
  if (Number.isNaN(end.getTime()) || end <= start) return null;
  const months =
    (end.getUTCFullYear() - start.getUTCFullYear()) * 12 +
    (end.getUTCMonth() - start.getUTCMonth());
  return Math.max(1, months);
}

/**
 * Fixed-rate amortization: months to payoff paying `paymentCents` per month
 * (applied after interest). Returns null if payment does not cover interest.
 */
export function monthsToPayoffFixedLoan(
  balanceCents: number,
  aprPercent: number,
  paymentCents: number
): number | null {
  if (balanceCents <= 0) return 0;
  if (paymentCents <= 0) return null;
  const r = monthlyRate(aprPercent);
  const b = balanceCents / 100;
  const p = paymentCents / 100;

  if (r === 0) {
    return Math.ceil(b / p);
  }

  const interestOnly = b * r;
  if (p <= interestOnly + 1e-9) return null;

  let months = 0;
  let bal = b;
  const maxMonths = 1200;
  while (bal > 0.01 && months < maxMonths) {
    const interest = bal * r;
    const principal = Math.min(p - interest, bal);
    if (principal <= 0) return null;
    bal -= principal;
    months += 1;
  }
  return months >= maxMonths ? null : months;
}

export type PayoffProjection = {
  debtId: string;
  months: number | null;
  totalPaidCents: number | null;
};

/**
 * Credit-card style: balance accrues monthly interest; pay fixed amount each month.
 */
export function projectCreditCardPayoff(
  balanceCents: number,
  aprPercent: number,
  monthlyPaymentCents: number,
  options?: { accrual?: MortgageAccrualMode }
): { months: number | null; totalPaidCents: number | null } {
  if (balanceCents <= 0) return { months: 0, totalPaidCents: 0 };
  if (monthlyPaymentCents <= 0) return { months: null, totalPaidCents: null };

  const mode = options?.accrual ?? "us_nominal_monthly";
  const r = periodicMonthlyRate(aprPercent, mode);
  let bal = balanceCents / 100;
  const pay = monthlyPaymentCents / 100;
  let months = 0;
  let totalPaid = 0;
  const maxMonths = 1200;

  while (bal > 0.01 && months < maxMonths) {
    const interest = bal * r;
    const principalPart = Math.min(pay - interest, bal);
    if (principalPart <= 0) {
      return { months: null, totalPaidCents: null };
    }
    bal -= principalPart;
    totalPaid += pay;
    months += 1;
  }

  if (months >= maxMonths) return { months: null, totalPaidCents: null };
  return { months, totalPaidCents: Math.round(totalPaid * 100) };
}

export type StrategyName = "snowball" | "avalanche";

export function orderDebts(debts: Debt[], strategy: StrategyName): Debt[] {
  const copy = [...debts];
  if (strategy === "snowball") {
    copy.sort((a, b) => a.balance_cents - b.balance_cents);
  } else {
    copy.sort((a, b) => b.interest_rate_apr - a.interest_rate_apr);
  }
  return copy;
}

/**
 * Simulate paying minimums on all debts, plus `extraPaymentCents` directed to one debt at a time
 * (snowball: smallest balance first; avalanche: highest APR first). Simplified credit-card model per debt.
 */
export type AmortizationRow = {
  month: number;
  paymentCents: number;
  principalCents: number;
  interestCents: number;
  balanceAfterCents: number;
};

export function buildAmortizationSchedule(
  balanceCents: number,
  aprPercent: number,
  monthlyPaymentCents: number,
  options?: { maxMonths?: number; accrual?: MortgageAccrualMode }
): AmortizationRow[] {
  const maxMonths = options?.maxMonths ?? 360;
  const mode = options?.accrual ?? "us_nominal_monthly";
  const rows: AmortizationRow[] = [];
  if (balanceCents <= 0 || monthlyPaymentCents <= 0) return rows;

  let bal = balanceCents / 100;
  const pay = monthlyPaymentCents / 100;
  const r = periodicMonthlyRate(aprPercent, mode);

  for (let m = 1; m <= maxMonths && bal > 0.01; m++) {
    const interest = bal * r;
    const principal = Math.min(pay - interest, bal);
    if (principal <= 0) break;
    const payment = principal + interest;
    bal -= principal;
    rows.push({
      month: m,
      paymentCents: Math.round(payment * 100),
      principalCents: Math.round(principal * 100),
      interestCents: Math.round(interest * 100),
      balanceAfterCents: Math.round(Math.max(0, bal) * 100),
    });
  }

  return rows;
}

export function simulateMultiDebtPayoff(
  debts: Debt[],
  strategy: StrategyName,
  extraPaymentCents: number
): {
  months: number | null;
  totalInterestCents: number | null;
  order: string[];
} {
  if (debts.length === 0) return { months: 0, totalInterestCents: 0, order: [] };

  const ordered = orderDebts(debts, strategy).map((d) => ({
    id: d.id,
    balance: d.balance_cents / 100,
    apr: d.interest_rate_apr,
    minPay: d.minimum_payment_cents / 100,
  }));

  let totalInterest = 0;
  let months = 0;
  const maxMonths = 1200;

  while (months < maxMonths) {
    const active = ordered.filter((d) => d.balance > 0.01);
    if (active.length === 0) {
      return {
        months,
        totalInterestCents: Math.round(totalInterest * 100),
        order: ordered.map((d) => d.id),
      };
    }

    const target = active[0];
    let extra = extraPaymentCents / 100;

    for (const d of ordered) {
      if (d.balance <= 0.01) continue;
      const r = monthlyRate(d.apr);
      const interest = d.balance * r;
      totalInterest += interest;
      let pay = d.minPay;
      if (d.id === target.id) {
        pay += extra;
        extra = 0;
      }
      const principal = Math.min(pay - interest, d.balance);
      if (principal <= 0 && d.balance > 0.01) {
        return { months: null, totalInterestCents: null, order: ordered.map((x) => x.id) };
      }
      d.balance -= Math.max(0, principal);
    }

    months += 1;
  }

  return { months: null, totalInterestCents: null, order: ordered.map((d) => d.id) };
}
