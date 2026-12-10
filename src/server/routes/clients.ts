import { zValidator } from "@hono/zod-validator";
import { and, asc, eq, isNull } from "drizzle-orm";
import { Hono } from "hono";
import { clients } from "../../../drizzle/schema";
import type { Honorific } from "../../shared/constants";
import {
  type ClientContact,
  clientContactSchema,
  createClientSchema,
  updateClientSchema,
} from "../../shared/schemas";
import { decryptOrNull, EncryptionUnavailableError, encryptText } from "../crypto";
import { getDb } from "../db";
import type { AppEnv } from "../env";
import { requireActive } from "../middleware/auth";

// 取引先（docs/design/0002-clients-contracts.md）。自分のデータだけを扱い、他人の ID には 404 を返す。
// 担当者（第三者の個人情報）は暗号化して保存し、ログに出さない

async function encryptContact(key: string | undefined, contact: ClientContact | null) {
  if (!contact || (contact.name === "" && contact.email === "")) return null;
  return encryptText(key, JSON.stringify(contact));
}

async function decryptContact(key: string | undefined, stored: string | null) {
  const plain = await decryptOrNull(key, stored);
  if (!plain) return null;
  const parsed = clientContactSchema.safeParse(JSON.parse(plain));
  return parsed.success ? parsed.data : null;
}

export const clientRoutes = new Hono<AppEnv>()
  .use(requireActive)

  .onError((err, c) => {
    if (err instanceof EncryptionUnavailableError) {
      return c.json({ error: "encryption_unavailable" }, 503);
    }
    throw err;
  })

  // 一覧（担当者は返さない）。?archived=true でアーカイブした取引先も含める
  .get("/", async (c) => {
    const me = c.get("user");
    const includeArchived = c.req.query("archived") === "true";
    const rows = await getDb(c.env)
      .select({
        id: clients.id,
        name: clients.name,
        honorific: clients.honorific,
        archivedAt: clients.archivedAt,
      })
      .from(clients)
      .where(
        includeArchived
          ? eq(clients.ownerId, me.id)
          : and(eq(clients.ownerId, me.id), isNull(clients.archivedAt)),
      )
      .orderBy(asc(clients.name));
    return c.json({
      clients: rows.map((r) => ({
        ...r,
        honorific: r.honorific as Honorific,
        archivedAt: r.archivedAt?.getTime() ?? null,
      })),
    });
  })

  .get("/:id", async (c) => {
    const [row] = await getDb(c.env)
      .select()
      .from(clients)
      .where(and(eq(clients.id, c.req.param("id")), eq(clients.ownerId, c.get("user").id)));
    if (!row) return c.json({ error: "not_found" }, 404);
    return c.json({
      id: row.id,
      name: row.name,
      honorific: row.honorific as Honorific,
      contact: await decryptContact(c.env.DATA_ENCRYPTION_KEY, row.contactEncrypted),
      note: row.note ?? "",
      archivedAt: row.archivedAt?.getTime() ?? null,
    });
  })

  .post("/", zValidator("json", createClientSchema), async (c) => {
    const input = c.req.valid("json");
    const [row] = await getDb(c.env)
      .insert(clients)
      .values({
        ownerId: c.get("user").id,
        name: input.name,
        honorific: input.honorific,
        contactEncrypted: await encryptContact(c.env.DATA_ENCRYPTION_KEY, input.contact),
        note: input.note,
      })
      .returning({ id: clients.id });
    return c.json({ id: row?.id ?? "" }, 201);
  })

  .patch("/:id", zValidator("json", updateClientSchema), async (c) => {
    const input = c.req.valid("json");
    const where = and(eq(clients.id, c.req.param("id")), eq(clients.ownerId, c.get("user").id));
    const updated = await getDb(c.env)
      .update(clients)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.honorific !== undefined ? { honorific: input.honorific } : {}),
        ...(input.note !== undefined ? { note: input.note } : {}),
        ...(input.contact !== undefined
          ? { contactEncrypted: await encryptContact(c.env.DATA_ENCRYPTION_KEY, input.contact) }
          : {}),
      })
      .where(where)
      .returning({ id: clients.id });
    if (updated.length === 0) return c.json({ error: "not_found" }, 404);
    return c.json({ ok: true as const });
  })

  // 取引先は削除せずアーカイブする（請求書の宛名として残るため）
  .post("/:id/archive", async (c) => {
    const updated = await getDb(c.env)
      .update(clients)
      .set({ archivedAt: new Date() })
      .where(and(eq(clients.id, c.req.param("id")), eq(clients.ownerId, c.get("user").id)))
      .returning({ id: clients.id });
    if (updated.length === 0) return c.json({ error: "not_found" }, 404);
    return c.json({ ok: true as const });
  })

  .post("/:id/unarchive", async (c) => {
    const updated = await getDb(c.env)
      .update(clients)
      .set({ archivedAt: null })
      .where(and(eq(clients.id, c.req.param("id")), eq(clients.ownerId, c.get("user").id)))
      .returning({ id: clients.id });
    if (updated.length === 0) return c.json({ error: "not_found" }, 404);
    return c.json({ ok: true as const });
  });
