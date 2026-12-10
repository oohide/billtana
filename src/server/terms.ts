import type { contractTerms } from "../../drizzle/schema";
import type { BillingType, RoundingMode, SettlementMethod } from "../shared/constants";
import type { Terms } from "../shared/schemas";
import { calcRates } from "../shared/settlement";

type TermsRow = typeof contractTerms.$inferSelect;

/** 入力（検証済み）を DB の列に直す。種別で使わない列は null にする */
export function termsToRow(t: Terms) {
  return {
    effectiveFrom: t.effectiveFrom,
    billingType: t.billingType,
    monthlyFee: t.billingType === "hourly" ? null : t.monthlyFee,
    hourlyRate: t.billingType === "hourly" ? t.hourlyRate : null,
    lowerMinutes: t.billingType === "settlement" ? t.lowerMinutes : null,
    upperMinutes: t.billingType === "settlement" ? t.upperMinutes : null,
    settlementMethod: t.billingType === "settlement" ? t.settlementMethod : null,
    excessRate:
      t.billingType === "settlement" && t.settlementMethod === "custom" ? t.excessRate : null,
    deductionRate:
      t.billingType === "settlement" && t.settlementMethod === "custom" ? t.deductionRate : null,
    timeRoundingMinutes: t.timeRoundingMinutes,
    timeRoundingMode: t.timeRoundingMode,
    rateRoundingUnit: t.rateRoundingUnit,
    rateRoundingMode: t.rateRoundingMode,
    amountRoundingMode: t.amountRoundingMode,
    closingDay: t.closingDay,
    paymentMonths: t.paymentMonths,
    paymentDay: t.paymentDay,
  };
}

/** DB の行を API の形にする。精算ありなら、計算した超過単価・控除単価もつける */
export function rowToTerms(r: TermsRow) {
  const rates =
    r.billingType === "settlement" &&
    r.monthlyFee !== null &&
    r.lowerMinutes !== null &&
    r.upperMinutes !== null &&
    r.settlementMethod !== null
      ? calcRates({
          monthlyFee: r.monthlyFee,
          lowerMinutes: r.lowerMinutes,
          upperMinutes: r.upperMinutes,
          settlementMethod: r.settlementMethod as SettlementMethod,
          excessRate: r.excessRate,
          deductionRate: r.deductionRate,
          rateRoundingUnit: r.rateRoundingUnit,
          rateRoundingMode: r.rateRoundingMode as RoundingMode,
        })
      : null;
  return {
    id: r.id,
    effectiveFrom: r.effectiveFrom,
    // 書き込みは Zod で検証済みなので、定数の型に寄せる
    billingType: r.billingType as BillingType,
    monthlyFee: r.monthlyFee,
    hourlyRate: r.hourlyRate,
    lowerMinutes: r.lowerMinutes,
    upperMinutes: r.upperMinutes,
    settlementMethod: r.settlementMethod as SettlementMethod | null,
    excessRate: r.excessRate,
    deductionRate: r.deductionRate,
    timeRoundingMinutes: r.timeRoundingMinutes,
    timeRoundingMode: r.timeRoundingMode as RoundingMode,
    rateRoundingUnit: r.rateRoundingUnit,
    rateRoundingMode: r.rateRoundingMode as RoundingMode,
    amountRoundingMode: r.amountRoundingMode as RoundingMode,
    closingDay: r.closingDay,
    paymentMonths: r.paymentMonths,
    paymentDay: r.paymentDay,
    rates,
  };
}
export type TermsView = ReturnType<typeof rowToTerms>;

/** 日本時間の今月（YYYY-MM） */
export function currentMonthJst(now = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
  })
    .format(now)
    .slice(0, 7);
}
