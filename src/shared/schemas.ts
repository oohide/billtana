import { z } from "zod";
import { NOTE_BODY_MAX, NOTE_TITLE_MAX, ROLE_VALUES, USER_STATUS_VALUES } from "./constants";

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
