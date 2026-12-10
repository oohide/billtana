import type { RoundingMode, SettlementMethod } from "./constants";

// 精算の計算（docs/design/0002-clients-contracts.md「超過単価・控除単価の計算」）。
// 画面のプレビューと、月次集計（0004）の両方で使う。お金は円の整数、時間は分の整数で扱い、
// 割り算は整数の分数のまま丸めて、浮動小数点の誤差を入れない

/** numerator / denominator を、正の整数として丸める */
export function divideRounded(numerator: number, denominator: number, mode: RoundingMode): number {
  if (!Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator) || denominator <= 0) {
    throw new RangeError("divideRounded: 整数の分子と正の整数の分母を渡してください");
  }
  const q = Math.floor(numerator / denominator);
  const r = numerator - q * denominator;
  if (r === 0) return q;
  switch (mode) {
    case "floor":
      return q;
    case "ceil":
      return q + 1;
    case "round":
      return r * 2 >= denominator ? q + 1 : q;
  }
}

export type RateInput = {
  monthlyFee: number;
  lowerMinutes: number;
  upperMinutes: number;
  settlementMethod: SettlementMethod;
  excessRate?: number | null;
  deductionRate?: number | null;
  rateRoundingUnit: number;
  rateRoundingMode: RoundingMode;
};

export type Rates = { excessRate: number; deductionRate: number };

/** 月額 ÷ 時間（分を時間に直す）を、丸め単位・丸め方で丸めた時間単価（円） */
function feePerHour(
  monthlyFee: number,
  minutesTimes: number,
  minutesDivisor: number,
  input: RateInput,
) {
  // monthlyFee ÷ (minutesTimes / minutesDivisor / 60) を unit 単位に丸める
  const unit = input.rateRoundingUnit;
  return (
    divideRounded(monthlyFee * 60 * minutesDivisor, minutesTimes * unit, input.rateRoundingMode) *
    unit
  );
}

/** 超過単価・控除単価（円/時間） */
export function calcRates(input: RateInput): Rates {
  const { monthlyFee, lowerMinutes, upperMinutes } = input;
  switch (input.settlementMethod) {
    case "upper_lower":
      return {
        excessRate: feePerHour(monthlyFee, upperMinutes, 1, input),
        deductionRate: feePerHour(monthlyFee, lowerMinutes, 1, input),
      };
    case "middle": {
      // 中間 = (上限 + 下限) ÷ 2。分母に 2 を残したまま計算する
      const rate = feePerHour(monthlyFee, upperMinutes + lowerMinutes, 2, input);
      return { excessRate: rate, deductionRate: rate };
    }
    case "custom":
      return { excessRate: input.excessRate ?? 0, deductionRate: input.deductionRate ?? 0 };
  }
}

/** ある月（YYYY-MM）に使う条件: effective_from がその月以前で最も新しいもの。なければ null */
export function selectTermsForMonth<T extends { effectiveFrom: string }>(
  terms: readonly T[],
  month: string,
): T | null {
  let found: T | null = null;
  for (const t of terms) {
    if (t.effectiveFrom <= month && (found === null || t.effectiveFrom > found.effectiveFrom)) {
      found = t;
    }
  }
  return found;
}

/** 分を「140:00」の形にする */
export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}:${String(m).padStart(2, "0")}`;
}
