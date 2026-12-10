import { describe, expect, it } from "vitest";
import { calcRates, divideRounded, formatMinutes, selectTermsForMonth } from "./settlement";

const base = {
  monthlyFee: 800_000,
  lowerMinutes: 140 * 60,
  upperMinutes: 180 * 60,
  rateRoundingUnit: 10,
  rateRoundingMode: "floor" as const,
};

describe("divideRounded", () => {
  it("丸め方ごとに整数で丸める", () => {
    expect(divideRounded(7, 2, "floor")).toBe(3);
    expect(divideRounded(7, 2, "round")).toBe(4);
    expect(divideRounded(7, 3, "round")).toBe(2);
    expect(divideRounded(7, 3, "ceil")).toBe(3);
    expect(divideRounded(6, 3, "ceil")).toBe(2);
  });

  it("分母が 0 以下なら例外", () => {
    expect(() => divideRounded(1, 0, "floor")).toThrow(RangeError);
  });
});

describe("calcRates", () => {
  it("上下割: 800,000円・140〜180時間・10円未満切り捨て → 4,440 / 5,710", () => {
    expect(calcRates({ ...base, settlementMethod: "upper_lower" })).toEqual({
      excessRate: 4440,
      deductionRate: 5710,
    });
  });

  it("上下割: 1円単位・四捨五入 → 4,444 / 5,714", () => {
    expect(
      calcRates({
        ...base,
        settlementMethod: "upper_lower",
        rateRoundingUnit: 1,
        rateRoundingMode: "round",
      }),
    ).toEqual({ excessRate: 4444, deductionRate: 5714 });
  });

  it("上下割: 100円単位・切り上げ → 4,500 / 5,800", () => {
    expect(
      calcRates({
        ...base,
        settlementMethod: "upper_lower",
        rateRoundingUnit: 100,
        rateRoundingMode: "ceil",
      }),
    ).toEqual({ excessRate: 4500, deductionRate: 5800 });
  });

  it("中間割: 160時間 → 5,000 / 5,000", () => {
    expect(calcRates({ ...base, settlementMethod: "middle" })).toEqual({
      excessRate: 5000,
      deductionRate: 5000,
    });
  });

  it("中間割: 上限と下限の合計が奇数の分でも分母を割り切らずに計算する（140:00〜180:01）", () => {
    // 中間 = 160:00.5 → 800,000 ÷ 160.008333… = 4999.739… → 10円切り捨てで 4,990
    expect(
      calcRates({ ...base, upperMinutes: 180 * 60 + 1, settlementMethod: "middle" }).excessRate,
    ).toBe(4990);
  });

  it("契約書の単価: 入力した値をそのまま使う", () => {
    expect(
      calcRates({ ...base, settlementMethod: "custom", excessRate: 4000, deductionRate: 6000 }),
    ).toEqual({ excessRate: 4000, deductionRate: 6000 });
  });
});

describe("selectTermsForMonth", () => {
  const terms = [
    { id: "b", effectiveFrom: "2026-04" },
    { id: "a", effectiveFrom: "2026-01" },
    { id: "c", effectiveFrom: "2026-10" },
  ];

  it("その月以前で最も新しい条件を選ぶ", () => {
    expect(selectTermsForMonth(terms, "2026-03")?.id).toBe("a");
    expect(selectTermsForMonth(terms, "2026-04")?.id).toBe("b");
    expect(selectTermsForMonth(terms, "2026-09")?.id).toBe("b");
    expect(selectTermsForMonth(terms, "2027-01")?.id).toBe("c");
  });

  it("最初の条件より前の月は null", () => {
    expect(selectTermsForMonth(terms, "2025-12")).toBeNull();
  });
});

describe("formatMinutes", () => {
  it("時:分 にする", () => {
    expect(formatMinutes(140 * 60)).toBe("140:00");
    expect(formatMinutes(139 * 60 + 53)).toBe("139:53");
  });
});
