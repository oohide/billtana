import { zValidator } from "@hono/zod-validator";
import { and, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { notes } from "../../../drizzle/schema";
import { createNoteSchema, updateNoteSchema } from "../../shared/schemas";
import { decryptOrNull, EncryptionUnavailableError, encryptText } from "../crypto";
import { getDb } from "../db";
import type { AppEnv } from "../env";
import { requireActive } from "../middleware/auth";
import { canManage } from "../permissions";

// サンプルの業務 API（メモの CRUD）。新しい機能を足すときの見本:
// requireActive → Zod で入力を検証 → 権限をクエリの条件でも絞る → 機微な値は暗号化して保存
export const noteRoutes = new Hono<AppEnv>()
  .use(requireActive)

  .onError((err, c) => {
    if (err instanceof EncryptionUnavailableError) {
      return c.json({ error: "encryption_unavailable" }, 503);
    }
    throw err;
  })

  // 自分のメモの一覧（本文は一覧では返さない）
  .get("/", async (c) => {
    const rows = await getDb(c.env)
      .select({ id: notes.id, title: notes.title, updatedAt: notes.updatedAt })
      .from(notes)
      .where(eq(notes.ownerId, c.get("user").id))
      .orderBy(desc(notes.updatedAt));
    return c.json({ notes: rows.map((r) => ({ ...r, updatedAt: r.updatedAt.getTime() })) });
  })

  .get("/:id", async (c) => {
    const [row] = await getDb(c.env)
      .select()
      .from(notes)
      .where(and(eq(notes.id, c.req.param("id")), eq(notes.ownerId, c.get("user").id)));
    if (!row) return c.json({ error: "not_found" }, 404);
    return c.json({
      id: row.id,
      title: row.title,
      body: (await decryptOrNull(c.env.DATA_ENCRYPTION_KEY, row.bodyEncrypted)) ?? "",
      updatedAt: row.updatedAt.getTime(),
    });
  })

  .post("/", zValidator("json", createNoteSchema), async (c) => {
    const input = c.req.valid("json");
    const [row] = await getDb(c.env)
      .insert(notes)
      .values({
        ownerId: c.get("user").id,
        title: input.title,
        bodyEncrypted: await encryptText(c.env.DATA_ENCRYPTION_KEY, input.body),
      })
      .returning({ id: notes.id });
    return c.json({ id: row?.id }, 201);
  })

  .patch("/:id", zValidator("json", updateNoteSchema), async (c) => {
    const input = c.req.valid("json");
    const db = getDb(c.env);
    const me = c.get("user");
    const [current] = await db
      .select({ ownerId: notes.ownerId })
      .from(notes)
      .where(eq(notes.id, c.req.param("id")));
    if (!current || !canManage(me, current.ownerId)) return c.json({ error: "not_found" }, 404);
    await db
      .update(notes)
      .set({
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.body !== undefined
          ? { bodyEncrypted: await encryptText(c.env.DATA_ENCRYPTION_KEY, input.body) }
          : {}),
      })
      .where(eq(notes.id, c.req.param("id")));
    return c.json({ ok: true as const });
  })

  .delete("/:id", async (c) => {
    const db = getDb(c.env);
    const [current] = await db
      .select({ ownerId: notes.ownerId })
      .from(notes)
      .where(eq(notes.id, c.req.param("id")));
    if (!current || !canManage(c.get("user"), current.ownerId)) {
      return c.json({ error: "not_found" }, 404);
    }
    await db.delete(notes).where(eq(notes.id, c.req.param("id")));
    return c.json({ ok: true as const });
  });
