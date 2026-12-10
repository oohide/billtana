import type { z } from "zod";
import {
  BILLING_TYPE_LABELS,
  BILLING_TYPE_VALUES,
  type BillingType,
  RATE_ROUNDING_UNIT_VALUES,
  ROUNDING_MODE_LABELS,
  ROUNDING_MODE_VALUES,
  type RoundingMode,
  SETTLEMENT_METHOD_LABELS,
  SETTLEMENT_METHOD_VALUES,
  type SettlementMethod,
  TIME_ROUNDING_MINUTES_VALUES,
} from "../../shared/constants";
import { type TermsInput, termsSchema } from "../../shared/schemas";
import { calcRates } from "../../shared/settlement";
import { yen } from "../lib/format";
import { Field, inputClass } from "./ui";

// 契約条件の入力欄（docs/design/0002-clients-contracts.md「画面」）。
// 精算幅は時間で入力し、送るときに分へ直す。超過単価・控除単価はその場で計算して見せる

export type TermsDraft = {
  effectiveFrom: string;
  billingType: BillingType;
  monthlyFee: string;
  hourlyRate: string;
  lowerHours: string;
  upperHours: string;
  settlementMethod: SettlementMethod;
  excessRate: string;
  deductionRate: string;
  timeRoundingMinutes: number;
  timeRoundingMode: RoundingMode;
  rateRoundingUnit: number;
  rateRoundingMode: RoundingMode;
  amountRoundingMode: RoundingMode;
};

export function emptyTermsDraft(effectiveFrom: string): TermsDraft {
  return {
    effectiveFrom,
    billingType: "settlement",
    monthlyFee: "",
    hourlyRate: "",
    lowerHours: "140",
    upperHours: "180",
    settlementMethod: "upper_lower",
    excessRate: "",
    deductionRate: "",
    timeRoundingMinutes: 1,
    timeRoundingMode: "floor",
    rateRoundingUnit: 10,
    rateRoundingMode: "floor",
    amountRoundingMode: "floor",
  };
}

type TermsLike = {
  effectiveFrom: string;
  billingType: BillingType;
  monthlyFee: number | null;
  hourlyRate: number | null;
  lowerMinutes: number | null;
  upperMinutes: number | null;
  settlementMethod: SettlementMethod | null;
  excessRate: number | null;
  deductionRate: number | null;
  timeRoundingMinutes: number;
  timeRoundingMode: RoundingMode;
  rateRoundingUnit: number;
  rateRoundingMode: RoundingMode;
  amountRoundingMode: RoundingMode;
};

const str = (n: number | null) => (n === null ? "" : String(n));
const hoursStr = (m: number | null) => (m === null ? "" : String(m / 60));

/** 保存済みの条件から入力欄を作る */
export function draftFromTerms(t: TermsLike, effectiveFrom = t.effectiveFrom): TermsDraft {
  return {
    effectiveFrom,
    billingType: t.billingType,
    monthlyFee: str(t.monthlyFee),
    hourlyRate: str(t.hourlyRate),
    lowerHours: hoursStr(t.lowerMinutes) || "140",
    upperHours: hoursStr(t.upperMinutes) || "180",
    settlementMethod: t.settlementMethod ?? "upper_lower",
    excessRate: str(t.excessRate),
    deductionRate: str(t.deductionRate),
    timeRoundingMinutes: t.timeRoundingMinutes,
    timeRoundingMode: t.timeRoundingMode,
    rateRoundingUnit: t.rateRoundingUnit,
    rateRoundingMode: t.rateRoundingMode,
    amountRoundingMode: t.amountRoundingMode,
  };
}

const num = (s: string) => (s.trim() === "" ? Number.NaN : Number(s.replaceAll(",", "")));
const toMinutes = (s: string) => Math.round(num(s) * 60);

/** 入力欄を API の入力に直す（検証は termsSchema） */
export function draftToInput(d: TermsDraft): TermsInput {
  const common = {
    effectiveFrom: d.effectiveFrom,
    timeRoundingMinutes: d.timeRoundingMinutes,
    timeRoundingMode: d.timeRoundingMode,
    rateRoundingUnit: d.rateRoundingUnit,
    rateRoundingMode: d.rateRoundingMode,
    amountRoundingMode: d.amountRoundingMode,
  };
  switch (d.billingType) {
    case "settlement":
      return {
        billingType: "settlement",
        monthlyFee: num(d.monthlyFee),
        lowerMinutes: toMinutes(d.lowerHours),
        upperMinutes: toMinutes(d.upperHours),
        settlementMethod: d.settlementMethod,
        excessRate: d.settlementMethod === "custom" ? num(d.excessRate) : null,
        deductionRate: d.settlementMethod === "custom" ? num(d.deductionRate) : null,
        ...common,
      };
    case "fixed":
      return { billingType: "fixed", monthlyFee: num(d.monthlyFee), ...common };
    case "hourly":
      return { billingType: "hourly", hourlyRate: num(d.hourlyRate), ...common };
  }
}

/** 入力欄ごとのエラー（path の先頭 → メッセージ） */
export function termsErrors(d: TermsDraft): Record<string, string> {
  const result = termsSchema.safeParse(draftToInput(d));
  if (result.success) return {};
  const errors: Record<string, string> = {};
  for (const issue of (result.error as z.ZodError).issues) {
    const key = String(issue.path[0] ?? "");
    errors[key] ??= issue.code === "custom" ? issue.message : "正しい値を入力してください";
  }
  return errors;
}

export function TermsFields({
  draft,
  onChange,
  showErrors,
  lockEffectiveFrom = false,
}: {
  draft: TermsDraft;
  onChange: (d: TermsDraft) => void;
  showErrors: boolean;
  lockEffectiveFrom?: boolean;
}) {
  const set = <K extends keyof TermsDraft>(key: K, value: TermsDraft[K]) =>
    onChange({ ...draft, [key]: value });
  const errors = showErrors ? termsErrors(draft) : {};

  const input = draftToInput(draft);
  const parsed = termsSchema.safeParse(input);
  const rates =
    parsed.success && parsed.data.billingType === "settlement" ? calcRates(parsed.data) : null;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="適用開始月" error={errors.effectiveFrom}>
          <input
            type="month"
            className={inputClass}
            value={draft.effectiveFrom}
            disabled={lockEffectiveFrom}
            onChange={(e) => set("effectiveFrom", e.target.value)}
            required
          />
        </Field>
        <Field label="契約の種別">
          <select
            className={inputClass}
            value={draft.billingType}
            onChange={(e) => set("billingType", e.target.value as BillingType)}
          >
            {BILLING_TYPE_VALUES.map((v) => (
              <option key={v} value={v}>
                {BILLING_TYPE_LABELS[v]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {draft.billingType === "hourly" ? (
        <Field label="時間単価（円・税抜）" error={errors.hourlyRate}>
          <input
            inputMode="numeric"
            className={inputClass}
            value={draft.hourlyRate}
            onChange={(e) => set("hourlyRate", e.target.value)}
            placeholder="5000"
          />
        </Field>
      ) : (
        <Field label="月額単価（円・税抜）" error={errors.monthlyFee}>
          <input
            inputMode="numeric"
            className={inputClass}
            value={draft.monthlyFee}
            onChange={(e) => set("monthlyFee", e.target.value)}
            placeholder="800000"
          />
        </Field>
      )}

      {draft.billingType === "settlement" && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="精算幅の下限（時間）" error={errors.lowerMinutes}>
              <input
                inputMode="decimal"
                className={inputClass}
                value={draft.lowerHours}
                onChange={(e) => set("lowerHours", e.target.value)}
              />
            </Field>
            <Field label="精算幅の上限（時間）" error={errors.upperMinutes}>
              <input
                inputMode="decimal"
                className={inputClass}
                value={draft.upperHours}
                onChange={(e) => set("upperHours", e.target.value)}
              />
            </Field>
            <Field label="精算方式">
              <select
                className={inputClass}
                value={draft.settlementMethod}
                onChange={(e) => set("settlementMethod", e.target.value as SettlementMethod)}
              >
                {SETTLEMENT_METHOD_VALUES.map((v) => (
                  <option key={v} value={v}>
                    {SETTLEMENT_METHOD_LABELS[v]}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          {draft.settlementMethod === "custom" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="超過単価（円/時間）" error={errors.excessRate}>
                <input
                  inputMode="numeric"
                  className={inputClass}
                  value={draft.excessRate}
                  onChange={(e) => set("excessRate", e.target.value)}
                />
              </Field>
              <Field label="控除単価（円/時間）" error={errors.deductionRate}>
                <input
                  inputMode="numeric"
                  className={inputClass}
                  value={draft.deductionRate}
                  onChange={(e) => set("deductionRate", e.target.value)}
                />
              </Field>
            </div>
          )}

          {draft.settlementMethod !== "custom" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="単価の丸め単位">
                <select
                  className={inputClass}
                  value={draft.rateRoundingUnit}
                  onChange={(e) => set("rateRoundingUnit", Number(e.target.value))}
                >
                  {RATE_ROUNDING_UNIT_VALUES.map((v) => (
                    <option key={v} value={v}>
                      {v}円
                    </option>
                  ))}
                </select>
              </Field>
              <RoundingSelect
                label="単価の丸め方"
                value={draft.rateRoundingMode}
                onChange={(v) => set("rateRoundingMode", v)}
              />
            </div>
          )}

          <div className="rounded-lg bg-accent-soft px-4 py-3 text-sm" aria-live="polite">
            {rates ? (
              <p>
                超過単価 <strong>{yen(rates.excessRate)}</strong>／時間　控除単価{" "}
                <strong>{yen(rates.deductionRate)}</strong>／時間
              </p>
            ) : (
              <p className="text-muted">
                月額と精算幅を入れると、超過・控除単価をここに表示します。
              </p>
            )}
          </div>
        </>
      )}

      <details className="text-sm">
        <summary className="cursor-pointer text-muted">時間と金額の端数処理</summary>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">
          <Field label="月の合計時間の丸め単位">
            <select
              className={inputClass}
              value={draft.timeRoundingMinutes}
              onChange={(e) => set("timeRoundingMinutes", Number(e.target.value))}
            >
              {TIME_ROUNDING_MINUTES_VALUES.map((v) => (
                <option key={v} value={v}>
                  {v}分
                </option>
              ))}
            </select>
          </Field>
          <RoundingSelect
            label="合計時間の丸め方"
            value={draft.timeRoundingMode}
            onChange={(v) => set("timeRoundingMode", v)}
          />
          <RoundingSelect
            label="金額の円未満"
            value={draft.amountRoundingMode}
            onChange={(v) => set("amountRoundingMode", v)}
          />
        </div>
      </details>
    </div>
  );
}

function RoundingSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: RoundingMode;
  onChange: (v: RoundingMode) => void;
}) {
  return (
    <Field label={label}>
      <select
        className={inputClass}
        value={value}
        onChange={(e) => onChange(e.target.value as RoundingMode)}
      >
        {ROUNDING_MODE_VALUES.map((v) => (
          <option key={v} value={v}>
            {ROUNDING_MODE_LABELS[v]}
          </option>
        ))}
      </select>
    </Field>
  );
}
