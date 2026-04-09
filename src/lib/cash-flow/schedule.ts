import type { CashFlowFrequency, CashFlowRule } from "@/types/database";
import {
  addDaysUtc,
  addMonthsUtc,
  compareIsoDate,
  parseIsoParts,
  startOfMonthUtc,
  toIsoUtc,
  utcDayOfWeek,
} from "./dates";

type RuleScheduleFields = Pick<
  CashFlowRule,
  | "frequency"
  | "start_date"
  | "end_date"
  | "custom_interval_days"
  | "weekly_dow"
  | "monthly_dom"
  | "semimonthly_second_dom"
  | "biweekly_anchor"
>;

function windowEnd(rule: RuleScheduleFields, toIso: string): string {
  if (!rule.end_date) return toIso;
  return compareIsoDate(rule.end_date, toIso) < 0 ? rule.end_date : toIso;
}

function inRuleWindow(rule: RuleScheduleFields, iso: string): boolean {
  if (compareIsoDate(iso, rule.start_date) < 0) return false;
  if (rule.end_date && compareIsoDate(iso, rule.end_date) > 0) return false;
  return true;
}

function pushUnique(sorted: string[], iso: string) {
  if (sorted.length === 0 || sorted[sorted.length - 1] !== iso) {
    sorted.push(iso);
  }
}

function generateWeekly(rule: RuleScheduleFields, fromIso: string, toIso: string): string[] {
  const dow = rule.weekly_dow ?? utcDayOfWeek(rule.start_date);
  let t = compareIsoDate(fromIso, rule.start_date) < 0 ? rule.start_date : fromIso;
  let guard = 0;
  while (utcDayOfWeek(t) !== dow && guard++ < 10) {
    t = addDaysUtc(t, 1);
  }
  const out: string[] = [];
  while (compareIsoDate(t, toIso) <= 0) {
    if (inRuleWindow(rule, t)) pushUnique(out, t);
    t = addDaysUtc(t, 7);
  }
  return out;
}

function generateBiweekly(rule: RuleScheduleFields, fromIso: string, toIso: string): string[] {
  let t = rule.biweekly_anchor ?? rule.start_date;
  while (compareIsoDate(t, rule.start_date) < 0) t = addDaysUtc(t, 14);
  const startAt = compareIsoDate(fromIso, rule.start_date) < 0 ? rule.start_date : fromIso;
  while (compareIsoDate(t, startAt) < 0) t = addDaysUtc(t, 14);
  const out: string[] = [];
  while (compareIsoDate(t, toIso) <= 0) {
    if (inRuleWindow(rule, t)) pushUnique(out, t);
    t = addDaysUtc(t, 14);
  }
  return out;
}

function generateSemimonthly(rule: RuleScheduleFields, fromIso: string, toIso: string): string[] {
  const dom1 = rule.monthly_dom ?? parseIsoParts(rule.start_date).d;
  const dom2 = rule.semimonthly_second_dom ?? 15;
  const startAt = compareIsoDate(fromIso, rule.start_date) < 0 ? rule.start_date : fromIso;
  let cur = startOfMonthUtc(startAt);
  const out: string[] = [];
  while (compareIsoDate(cur, toIso) <= 0) {
    const { y, m } = parseIsoParts(cur);
    for (const dom of [dom1, dom2]) {
      const dt = toIsoUtc(y, m, dom);
      if (
        compareIsoDate(dt, startAt) >= 0 &&
        compareIsoDate(dt, toIso) <= 0 &&
        inRuleWindow(rule, dt)
      ) {
        pushUnique(out, dt);
      }
    }
    cur = addMonthsUtc(cur, 1);
  }
  return out;
}

function generateMonthlyLike(
  rule: RuleScheduleFields,
  fromIso: string,
  toIso: string,
  monthStep: number
): string[] {
  const dom = rule.monthly_dom ?? parseIsoParts(rule.start_date).d;
  const startAt = compareIsoDate(fromIso, rule.start_date) < 0 ? rule.start_date : fromIso;
  let cur = rule.start_date;
  while (compareIsoDate(cur, startAt) < 0) {
    cur = addMonthsUtc(cur, monthStep);
  }
  const out: string[] = [];
  while (compareIsoDate(cur, toIso) <= 0) {
    const { y, m } = parseIsoParts(cur);
    const dt = toIsoUtc(y, m, dom);
    if (compareIsoDate(dt, startAt) >= 0 && compareIsoDate(dt, toIso) <= 0 && inRuleWindow(rule, dt)) {
      pushUnique(out, dt);
    }
    cur = addMonthsUtc(cur, monthStep);
  }
  return out;
}

function generateCustom(rule: RuleScheduleFields, fromIso: string, toIso: string): string[] {
  const n = rule.custom_interval_days ?? 1;
  const startAt = compareIsoDate(fromIso, rule.start_date) < 0 ? rule.start_date : fromIso;
  let t = rule.start_date;
  while (compareIsoDate(t, startAt) < 0) t = addDaysUtc(t, n);
  const out: string[] = [];
  while (compareIsoDate(t, toIso) <= 0) {
    if (inRuleWindow(rule, t)) pushUnique(out, t);
    t = addDaysUtc(t, n);
  }
  return out;
}

export function listOccurrenceDatesInRange(
  rule: RuleScheduleFields,
  fromIso: string,
  toIso: string
): string[] {
  if (compareIsoDate(rule.start_date, toIso) > 0) return [];
  const end = windowEnd(rule, toIso);
  if (compareIsoDate(fromIso, end) > 0) return [];

  const freq: CashFlowFrequency = rule.frequency;
  switch (freq) {
    case "weekly":
      return generateWeekly(rule, fromIso, end);
    case "biweekly":
      return generateBiweekly(rule, fromIso, end);
    case "semimonthly":
      return generateSemimonthly(rule, fromIso, end);
    case "monthly":
      return generateMonthlyLike(rule, fromIso, end, 1);
    case "quarterly":
      return generateMonthlyLike(rule, fromIso, end, 3);
    case "yearly":
      return generateMonthlyLike(rule, fromIso, end, 12);
    case "custom":
      return generateCustom(rule, fromIso, end);
  }
}
