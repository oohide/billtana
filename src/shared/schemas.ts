import { z } from "zod";
import {
  AMOUNT_MAX,
  CLIENT_NAME_MAX,
  CONTRACT_NAME_MAX,
  HONORIFIC_VALUES,
  MEMO_MAX,
  MINUTES_MAX,
  NOTE_BODY_MAX,
  NOTE_TITLE_MAX,
  RATE_ROUNDING_UNIT_VALUES,
  ROLE_VALUES,
  ROUNDING_MODE_VALUES,
  SETTLEMENT_METHOD_VALUES,
  TIME_ROUNDING_MINUTES_VALUES,
  USER_STATUS_VALUES,
} from "./constants";

// API の入力スキーマ。サーバー（@hono/zod-validator）とフロント（フォームの検証）で同じものを使う

export const createNoteSchema = z.object({
  title: z.string().trim().min(1).max(NOTE_TITLE_MAX),
  body: z.string().trim().max(NOTE_BODY_MAX).default(""),
});
export type CreateNoteInput = z.infer<typeof createNoteSchema>;

export const updateNoteSchema = createNoteSchema.partial();
export type UpdateNoteInput = z.infer<typeof updateNoteSchema>;

export const updateUserSchema = z.object({
  status: z.enum(USER_STATUS_VALUES).optional(),
  role: z.enum(ROLE_VALUES).optional(),
});
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

// ---- 暦の日付・月（ADR 0002）----

/** YYYY-MM-DD の実在する日付 */
export const dateSchema = z.iso.date();

/** YYYY-MM */
export const monthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "YYYY-MM の形で入力してください");

// ---- 取引先（docs/design/0002-clients-contracts.md）----

const memo = z.string().trim().max(MEMO_MAX);

export const clientContactSchema = z.object({
  name: z.string().trim().max(100).default(""),
  email: z.union([z.literal(""), z.email()]).default(""),
});
export type ClientContact = z.infer<typeof clientContactSchema>;

export const createClientSchema = z.object({
  name: z.string().trim().min(1).max(CLIENT_NAME_MAX),
  honorific: z.enum(HONORIFIC_VALUES).default("onchu"),
  contact: clientContactSchema.nullable().default(null),
  note: memo.default(""),
});
export type CreateClientInput = z.input<typeof createClientSchema>;

export const updateClientSchema = z.object({
  name: z.string().trim().min(1).max(CLIENT_NAME_MAX).optional(),
  honorific: z.enum(HONORIFIC_VALUES).optional(),
  contact: clientContactSchema.nullable().optional(),
  note: memo.optional(),
});
export type UpdateClientInput = z.input<typeof updateClientSchema>;

// ---- 契約条件 ----

const amount = z.number().int().min(0).max(AMOUNT_MAX);
const minutes = z.number().int().min(0).max(MINUTES_MAX);
const dayOfMonth = z.number().int().min(0).max(28); // 0 は月末

/** 丸め方と、フェーズ2で使う締め日・支払サイト（種別によらず共通） */
const termsCommon = {
  effectiveFrom: monthSchema,
  timeRoundingMinutes: z
    .number()
    .int()
    .refine((v) => (TIME_ROUNDING_MINUTES_VALUES as readonly number[]).includes(v))
    .default(1),
  timeRoundingMode: z.enum(ROUNDING_MODE_VALUES).default("floor"),
  rateRoundingUnit: z
    .number()
    .int()
    .refine((v) => (RATE_ROUNDING_UNIT_VALUES as readonly number[]).includes(v))
    .default(1),
  rateRoundingMode: z.enum(ROUNDING_MODE_VALUES).default("floor"),
  amountRoundingMode: z.enum(ROUNDING_MODE_VALUES).default("floor"),
  closingDay: dayOfMonth.nullable().default(null),
  paymentMonths: z.number().int().min(0).max(6).nullable().default(null),
  paymentDay: dayOfMonth.nullable().default(null),
};

export const termsSchema = z
  .discriminatedUnion("billingType", [
    z.object({
      billingType: z.literal("settlement"),
      monthlyFee: amount,
      lowerMinutes: minutes,
      upperMinutes: minutes,
      settlementMethod: z.enum(SETTLEMENT_METHOD_VALUES),
      excessRate: amount.nullable().default(null),
      deductionRate: amount.nullable().default(null),
      ...termsCommon,
    }),
    z.object({ billingType: z.literal("fixed"), monthlyFee: amount, ...termsCommon }),
    z.object({ billingType: z.literal("hourly"), hourlyRate: amount, ...termsCommon }),
  ])
  .superRefine((t, ctx) => {
    if (t.billingType !== "settlement") return;
    if (t.lowerMinutes >= t.upperMinutes) {
      ctx.addIssue({
        code: "custom",
        path: ["upperMinutes"],
        message: "精算幅の上限は下限より大きくしてください",
      });
    }
    if (t.settlementMethod === "custom") {
      for (const key of ["excessRate", "deductionRate"] as const) {
        if (t[key] === null) {
          ctx.addIssue({ code: "custom", path: [key], message: "契約書の単価を入力してください" });
        }
      }
    }
  });
export type TermsInput = z.input<typeof termsSchema>;
export type Terms = z.output<typeof termsSchema>;

// ---- 案件 ----

const contractBase = z.object({
  clientId: z.string().min(1),
  name: z.string().trim().min(1).max(CONTRACT_NAME_MAX),
  startDate: dateSchema,
  endDate: dateSchema.nullable().default(null),
  note: memo.default(""),
});

function endAfterStart(v: { startDate?: string; endDate?: string | null }, ctx: z.RefinementCtx) {
  if (v.startDate && v.endDate && v.endDate < v.startDate) {
    ctx.addIssue({
      code: "custom",
      path: ["endDate"],
      message: "終了日は開始日以降にしてください",
    });
  }
}

/** 案件と最初の条件をまとめて登録する */
export const createContractSchema = contractBase
  .extend({ terms: termsSchema })
  .superRefine(endAfterStart);
export type CreateContractInput = z.input<typeof createContractSchema>;

/** 案件の基本情報だけを変える（取引先と条件は変えない） */
export const updateContractSchema = z
  .object({
    name: contractBase.shape.name.optional(),
    startDate: dateSchema.optional(),
    endDate: dateSchema.nullable().optional(),
    note: memo.optional(),
  })
  .superRefine(endAfterStart);
export type UpdateContractInput = z.input<typeof updateContractSchema>;
