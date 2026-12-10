import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import {
  BILLING_TYPE_VALUES,
  HONORIFIC_VALUES,
  ROLE_VALUES,
  ROUNDING_MODE_VALUES,
  SETTLEMENT_METHOD_VALUES,
  USER_STATUS_VALUES,
} from "../src/shared/constants";

// 日時は UTC の Unix ミリ秒で保存し、表示するときにローカル時刻に直す
const timestamps = {
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
};

// ---- Better Auth のテーブル（列名は Better Auth の既定に合わせる）----

export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" }).notNull().default(false),
  image: text("image"),
  // 承認制: 管理者が承認するまで pending（src/server/auth.ts の additionalFields と対応）
  status: text("status", { enum: USER_STATUS_VALUES }).notNull().default("pending"),
  role: text("role", { enum: ROLE_VALUES }).notNull().default("member"),
  ...timestamps,
});

export const session = sqliteTable("session", {
  id: text("id").primaryKey(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  token: text("token").notNull().unique(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  ...timestamps,
});

export const account = sqliteTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: integer("access_token_expires_at", { mode: "timestamp_ms" }),
  refreshTokenExpiresAt: integer("refresh_token_expires_at", { mode: "timestamp_ms" }),
  scope: text("scope"),
  password: text("password"),
  ...timestamps,
});

export const verification = sqliteTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  ...timestamps,
});

// ---- アプリのテーブル（サンプル: メモ）----
// 主キーは推測されにくい UUID。連番を URL に出さない

export const notes = sqliteTable("notes", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  ownerId: text("owner_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  // 本文はアプリ層で暗号化して保存する（src/server/crypto.ts の v1:<iv>:<暗号文>）
  bodyEncrypted: text("body_encrypted"),
  ...timestamps,
});

// ---- 取引先・案件（docs/design/0002-clients-contracts.md）----
// 暦の日付は YYYY-MM-DD、月は YYYY-MM の文字列で持つ（ADR 0002）

export const clients = sqliteTable(
  "clients",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // 請求書の宛名に使う正式名称
    name: text("name").notNull(),
    honorific: text("honorific", { enum: HONORIFIC_VALUES }).notNull().default("onchu"),
    // 担当者の氏名・メール（JSON）。第三者の個人情報なので暗号化して保存する
    contactEncrypted: text("contact_encrypted"),
    note: text("note"),
    archivedAt: integer("archived_at", { mode: "timestamp_ms" }),
    ...timestamps,
  },
  (t) => [index("clients_owner_idx").on(t.ownerId)],
);

export const contracts = sqliteTable(
  "contracts",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    clientId: text("client_id")
      .notNull()
      .references(() => clients.id),
    name: text("name").notNull(),
    startDate: text("start_date").notNull(),
    endDate: text("end_date"),
    note: text("note"),
    ...timestamps,
  },
  (t) => [index("contracts_owner_idx").on(t.ownerId), index("contracts_client_idx").on(t.clientId)],
);

// 期間ごとの契約条件。条件を変えるときは行を書き換えず、新しい effective_from の行を足す
export const contractTerms = sqliteTable(
  "contract_terms",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    contractId: text("contract_id")
      .notNull()
      .references(() => contracts.id, { onDelete: "cascade" }),
    effectiveFrom: text("effective_from").notNull(),
    billingType: text("billing_type", { enum: BILLING_TYPE_VALUES }).notNull(),
    monthlyFee: integer("monthly_fee"),
    hourlyRate: integer("hourly_rate"),
    lowerMinutes: integer("lower_minutes"),
    upperMinutes: integer("upper_minutes"),
    settlementMethod: text("settlement_method", { enum: SETTLEMENT_METHOD_VALUES }),
    excessRate: integer("excess_rate"),
    deductionRate: integer("deduction_rate"),
    timeRoundingMinutes: integer("time_rounding_minutes").notNull().default(1),
    timeRoundingMode: text("time_rounding_mode", { enum: ROUNDING_MODE_VALUES })
      .notNull()
      .default("floor"),
    rateRoundingUnit: integer("rate_rounding_unit").notNull().default(1),
    rateRoundingMode: text("rate_rounding_mode", { enum: ROUNDING_MODE_VALUES })
      .notNull()
      .default("floor"),
    amountRoundingMode: text("amount_rounding_mode", { enum: ROUNDING_MODE_VALUES })
      .notNull()
      .default("floor"),
    // 締め日・支払サイトはフェーズ2（請求書・入金）で使う。今は任意入力
    closingDay: integer("closing_day"),
    paymentMonths: integer("payment_months"),
    paymentDay: integer("payment_day"),
    ...timestamps,
  },
  (t) => [uniqueIndex("contract_terms_contract_month_uq").on(t.contractId, t.effectiveFrom)],
);
