import type { TermsView } from "../../server/terms";
import { BILLING_TYPE_LABELS, SETTLEMENT_METHOD_LABELS } from "../../shared/constants";
import { hours, yen } from "../lib/format";

/** 条件の要約（例: 精算あり月額 800,000円・140:00〜180:00h・上下割） */
export function termsHeadline(t: TermsView): string {
  switch (t.billingType) {
    case "settlement":
      return `${yen(t.monthlyFee)}・${hours(t.lowerMinutes)}〜${hours(t.upperMinutes)}・${
        t.settlementMethod ? SETTLEMENT_METHOD_LABELS[t.settlementMethod] : ""
      }`;
    case "fixed":
      return `${yen(t.monthlyFee)}（固定）`;
    case "hourly":
      return `${yen(t.hourlyRate)}／時間`;
  }
}

export function TermsSummary({ terms }: { terms: TermsView }) {
  return (
    <div className="text-sm">
      <p>
        <span className="text-muted">{BILLING_TYPE_LABELS[terms.billingType]}</span>{" "}
        {termsHeadline(terms)}
      </p>
      {terms.rates && (
        <p className="text-muted">
          超過 {yen(terms.rates.excessRate)}／h・控除 {yen(terms.rates.deductionRate)}／h
        </p>
      )}
    </div>
  );
}
