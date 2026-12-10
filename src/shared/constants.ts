// フロントとバックで共有する定数。DB の列の値は Zod でも検証する（D1 は enum を強制しないため）

export const APP_NAME = "billtana";

/** 承認制: 新しいユーザーは pending。管理者が active（承認）か rejected（見送り）にする */
export const USER_STATUS_VALUES = ["pending", "active", "rejected"] as const;
export type UserStatus = (typeof USER_STATUS_VALUES)[number];

/** システム上の役割。権限の判定は src/server/permissions.ts に集める */
export const ROLE_VALUES = ["admin", "member"] as const;
export type Role = (typeof ROLE_VALUES)[number];

export const NOTE_TITLE_MAX = 100;
export const NOTE_BODY_MAX = 2000;

// ---- 取引先・案件（docs/design/0002-clients-contracts.md）----

/** 敬称: 御中 / 様 */
export const HONORIFIC_VALUES = ["onchu", "sama"] as const;
export type Honorific = (typeof HONORIFIC_VALUES)[number];
export const HONORIFIC_LABELS: Record<Honorific, string> = { onchu: "御中", sama: "様" };

/** 精算あり月額 / 固定月額 / 時間単価 */
export const BILLING_TYPE_VALUES = ["settlement", "fixed", "hourly"] as const;
export type BillingType = (typeof BILLING_TYPE_VALUES)[number];
export const BILLING_TYPE_LABELS: Record<BillingType, string> = {
  settlement: "精算あり月額",
  fixed: "固定月額",
  hourly: "時間単価",
};

/** 上下割 / 中間割 / 契約書の単価 */
export const SETTLEMENT_METHOD_VALUES = ["upper_lower", "middle", "custom"] as const;
export type SettlementMethod = (typeof SETTLEMENT_METHOD_VALUES)[number];
export const SETTLEMENT_METHOD_LABELS: Record<SettlementMethod, string> = {
  upper_lower: "上下割",
  middle: "中間割",
  custom: "契約書の単価",
};

/** 切り捨て / 四捨五入 / 切り上げ */
export const ROUNDING_MODE_VALUES = ["floor", "round", "ceil"] as const;
export type RoundingMode = (typeof ROUNDING_MODE_VALUES)[number];
export const ROUNDING_MODE_LABELS: Record<RoundingMode, string> = {
  floor: "切り捨て",
  round: "四捨五入",
  ceil: "切り上げ",
};

/** 月の合計時間の丸め単位（分） */
export const TIME_ROUNDING_MINUTES_VALUES = [1, 5, 10, 15, 30, 60] as const;
/** 超過・控除単価の丸め単位（円） */
export const RATE_ROUNDING_UNIT_VALUES = [1, 10, 100] as const;

export const CLIENT_NAME_MAX = 100;
export const CONTRACT_NAME_MAX = 100;
export const MEMO_MAX = 1000;
/** 金額の上限（円）。入力ミスの桁違いを防ぐ */
export const AMOUNT_MAX = 100_000_000;
/** 精算幅の上限（分）。1か月 = 744 時間 */
export const MINUTES_MAX = 744 * 60;
