import { describe, expect, it } from "vitest";
import { createClientSchema, createContractSchema, monthSchema, termsSchema } from "./schemas";

const settlement = {
  billingType: "settlement",
  effectiveFrom: "2026-01",
  monthlyFee: 800_000,
  lowerMinutes: 140 * 60,
  upperMinutes: 180 * 60,
  settlementMethod: "upper_lower",
} as const;

describe("termsSchema", () => {
  it("精算あり月額: 丸め方は既定値で埋まる", () => {
    const t = termsSchema.parse(settlement);
    expect(t).toMatchObject({
      timeRoundingMinutes: 1,
      rateRoundingMode: "floor",
      closingDay: null,
    });
  });

  it("精算あり月額: 月額・精算幅・精算方式は必須", () => {
    const { monthlyFee: _, ...rest } = settlement;
    expect(termsSchema.safeParse(rest).success).toBe(false);
    expect(termsSchema.safeParse({ ...settlement, settlementMethod: undefined }).success).toBe(
      false,
    );
  });

  it("精算あり月額: 下限 < 上限", () => {
    expect(termsSchema.safeParse({ ...settlement, lowerMinutes: 180 * 60 }).success).toBe(false);
  });

  it("契約書の単価なら超過・控除単価も必須", () => {
    expect(termsSchema.safeParse({ ...settlement, settlementMethod: "custom" }).success).toBe(
      false,
    );
    expect(
      termsSchema.safeParse({
        ...settlement,
        settlementMethod: "custom",
        excessRate: 4000,
        deductionRate: 6000,
      }).success,
    ).toBe(true);
  });

  it("固定月額は月額、時間単価は時間単価が必須", () => {
    expect(termsSchema.safeParse({ billingType: "fixed", effectiveFrom: "2026-01" }).success).toBe(
      false,
    );
    expect(
      termsSchema.safeParse({ billingType: "fixed", effectiveFrom: "2026-01", monthlyFee: 500_000 })
        .success,
    ).toBe(true);
    expect(
      termsSchema.safeParse({ billingType: "hourly", effectiveFrom: "2026-01", hourlyRate: 5000 })
        .success,
    ).toBe(true);
  });

  it("金額は 0 以上の整数、丸め単位は決まった値だけ", () => {
    expect(termsSchema.safeParse({ ...settlement, monthlyFee: -1 }).success).toBe(false);
    expect(termsSchema.safeParse({ ...settlement, monthlyFee: 1.5 }).success).toBe(false);
    expect(termsSchema.safeParse({ ...settlement, rateRoundingUnit: 50 }).success).toBe(false);
    expect(termsSchema.safeParse({ ...settlement, timeRoundingMinutes: 7 }).success).toBe(false);
  });

  it("未知の種別・丸め方を弾く（D1 は enum を強制しないため）", () => {
    expect(termsSchema.safeParse({ ...settlement, billingType: "daily" }).success).toBe(false);
    expect(termsSchema.safeParse({ ...settlement, rateRoundingMode: "bankers" }).success).toBe(
      false,
    );
  });
});

describe("monthSchema", () => {
  it("YYYY-MM だけを受け付ける", () => {
    expect(monthSchema.safeParse("2026-12").success).toBe(true);
    expect(monthSchema.safeParse("2026-13").success).toBe(false);
    expect(monthSchema.safeParse("2026-1").success).toBe(false);
  });
});

describe("createContractSchema", () => {
  const input = {
    clientId: "c1",
    name: "決済基盤のバックエンド開発",
    startDate: "2026-01-05",
    terms: settlement,
  };

  it("終了日は省略でき、開始日より前は弾く", () => {
    expect(createContractSchema.parse(input).endDate).toBeNull();
    expect(createContractSchema.safeParse({ ...input, endDate: "2025-12-31" }).success).toBe(false);
    expect(createContractSchema.safeParse({ ...input, endDate: "2026-01-05" }).success).toBe(true);
  });

  it("実在しない日付を弾く", () => {
    expect(createContractSchema.safeParse({ ...input, startDate: "2026-02-30" }).success).toBe(
      false,
    );
  });
});

describe("createClientSchema", () => {
  it("敬称は御中が既定、担当者のメールは空か正しい形", () => {
    expect(createClientSchema.parse({ name: "株式会社サンプル" }).honorific).toBe("onchu");
    expect(
      createClientSchema.safeParse({ name: "株式会社サンプル", contact: { email: "x" } }).success,
    ).toBe(false);
    expect(
      createClientSchema.safeParse({
        name: "株式会社サンプル",
        contact: { name: "山田 太郎", email: "taro@example.com" },
      }).success,
    ).toBe(true);
  });
});
