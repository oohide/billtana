import { describe, expect, it } from "vitest";
import { NOTE_TITLE_MAX } from "./constants";
import { createNoteSchema, updateUserSchema } from "./schemas";

describe("createNoteSchema", () => {
  it("前後の空白を取り、本文は省略できる", () => {
    expect(createNoteSchema.parse({ title: "  買い物  " })).toEqual({ title: "買い物", body: "" });
  });

  it("空のタイトルと長すぎるタイトルを弾く", () => {
    expect(createNoteSchema.safeParse({ title: "   " }).success).toBe(false);
    expect(createNoteSchema.safeParse({ title: "a".repeat(NOTE_TITLE_MAX + 1) }).success).toBe(
      false,
    );
  });
});

describe("updateUserSchema", () => {
  it("定義された状態と役割だけを受け付ける（D1 は enum を強制しないため）", () => {
    expect(updateUserSchema.safeParse({ status: "active", role: "admin" }).success).toBe(true);
    expect(updateUserSchema.safeParse({ status: "unknown" }).success).toBe(false);
    expect(updateUserSchema.safeParse({ role: "owner" }).success).toBe(false);
  });
});
