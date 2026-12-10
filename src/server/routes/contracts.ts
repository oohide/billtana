import { zValidator } from "@hono/zod-validator";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { Hono } from "hono";
import { clients, contracts, contractTerms } from "../../../drizzle/schema";
import { createContractSchema, termsSchema, updateContractSchema } from "../../shared/schemas";
import { selectTermsForMonth } from "../../shared/settlement";
import { getDb } from "../db";
import type { AppEnv } from "../env";
import { requireActive } from "../middleware/auth";
import { currentMonthJst, rowToTerms, termsToRow } from "../terms";

// 案件と契約条件（docs/design/0002-clients-contracts.md）。自分のデータだけを扱い、他人の ID には 404 を返す。
// 条件は期間ごとに持ち、条件を変えるときは新しい effective_from の行を足す（過去の月の計算を変えない）

export const contractRoutes = new Hono<AppEnv>()
  .use(requireActive)

  // 一覧: 取引先名と、今月の条件をつける。継続中の案件を上に
  .get("/", async (c) => {
    const db = getDb(c.env);
    const me = c.get("user");
    const rows = await db
      .select({
        id: contracts.id,
        name: contracts.name,
        startDate: contracts.startDate,
        endDate: contracts.endDate,
        clientId: contracts.clientId,
        clientName: clients.name,
      })
      .from(contracts)
      .innerJoin(clients, eq(clients.id, contracts.clientId))
      .where(eq(contracts.ownerId, me.id))
      .orderBy(desc(contracts.startDate));

    const terms =
      rows.length === 0
        ? []
        : await db
            .select()
            .from(contractTerms)
            .where(
              inArray(
                contractTerms.contractId,
                rows.map((r) => r.id),
              ),
            );

    const month = currentMonthJst();
    const today = new Date().toISOString().slice(0, 10);
    const list = rows.map((r) => {
      const own = terms.filter((t) => t.contractId === r.id);
      // 開始前の案件は、最初の条件を見せる
      const current =
        selectTermsForMonth(own, month) ??
        own.sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom))[0];
      return {
        ...r,
        active: r.endDate === null || r.endDate >= today,
        currentTerms: current ? rowToTerms(current) : null,
      };
    });
    list.sort((a, b) => Number(b.active) - Number(a.active));
    return c.json({ month, contracts: list });
  })

  .get("/:id", async (c) => {
    const db = getDb(c.env);
    const [row] = await db
      .select({
        id: contracts.id,
        name: contracts.name,
        startDate: contracts.startDate,
        endDate: contracts.endDate,
        note: contracts.note,
        clientId: contracts.clientId,
        clientName: clients.name,
      })
      .from(contracts)
      .innerJoin(clients, eq(clients.id, contracts.clientId))
      .where(and(eq(contracts.id, c.req.param("id")), eq(contracts.ownerId, c.get("user").id)));
    if (!row) return c.json({ error: "not_found" }, 404);
    const terms = await db
      .select()
      .from(contractTerms)
      .where(eq(contractTerms.contractId, row.id))
      .orderBy(asc(contractTerms.effectiveFrom));
    return c.json({ ...row, note: row.note ?? "", terms: terms.map(rowToTerms) });
  })

  // 案件と最初の条件をまとめて登録
  .post("/", zValidator("json", createContractSchema), async (c) => {
    const input = c.req.valid("json");
    const db = getDb(c.env);
    const me = c.get("user");

    // 取引先が自分のもので、アーカイブされていないこと
    const [client] = await db
      .select({ archivedAt: clients.archivedAt })
      .from(clients)
      .where(and(eq(clients.id, input.clientId), eq(clients.ownerId, me.id)));
    if (!client) return c.json({ error: "client_not_found" }, 400);
    if (client.archivedAt) return c.json({ error: "client_archived" }, 400);
    // 開始月から計算できるよう、最初の条件は開始月以前から有効にする
    if (input.terms.effectiveFrom > input.startDate.slice(0, 7)) {
      return c.json({ error: "terms_after_start" }, 400);
    }

    const id = crypto.randomUUID();
    await db.batch([
      db.insert(contracts).values({
        id,
        ownerId: me.id,
        clientId: input.clientId,
        name: input.name,
        startDate: input.startDate,
        endDate: input.endDate,
        note: input.note,
      }),
      db.insert(contractTerms).values({ contractId: id, ...termsToRow(input.terms) }),
    ]);
    return c.json({ id }, 201);
  })

  // 基本情報だけを変える（取引先と条件は変えない）
  .patch("/:id", zValidator("json", updateContractSchema), async (c) => {
    const input = c.req.valid("json");
    const db = getDb(c.env);
    const where = and(eq(contracts.id, c.req.param("id")), eq(contracts.ownerId, c.get("user").id));
    const [current] = await db
      .select({ startDate: contracts.startDate, endDate: contracts.endDate })
      .from(contracts)
      .where(where);
    if (!current) return c.json({ error: "not_found" }, 404);
    // 片方だけ変えたときも、終了日 ≥ 開始日を保つ
    const startDate = input.startDate ?? current.startDate;
    const endDate = input.endDate !== undefined ? input.endDate : current.endDate;
    if (endDate !== null && endDate < startDate) return c.json({ error: "end_before_start" }, 400);

    await db
      .update(contracts)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.startDate !== undefined ? { startDate: input.startDate } : {}),
        ...(input.endDate !== undefined ? { endDate: input.endDate } : {}),
        ...(input.note !== undefined ? { note: input.note } : {}),
      })
      .where(where);
    return c.json({ ok: true as const });
  })

  // ある月からの新しい条件を足す
  .post("/:id/terms", zValidator("json", termsSchema), async (c) => {
    const input = c.req.valid("json");
    const db = getDb(c.env);
    const contractId = c.req.param("id");
    const [owned] = await db
      .select({ id: contracts.id })
      .from(contracts)
      .where(and(eq(contracts.id, contractId), eq(contracts.ownerId, c.get("user").id)));
    if (!owned) return c.json({ error: "not_found" }, 404);

    const [dup] = await db
      .select({ id: contractTerms.id })
      .from(contractTerms)
      .where(
        and(
          eq(contractTerms.contractId, contractId),
          eq(contractTerms.effectiveFrom, input.effectiveFrom),
        ),
      );
    if (dup) return c.json({ error: "terms_month_exists" }, 409);

    const [row] = await db
      .insert(contractTerms)
      .values({ contractId, ...termsToRow(input) })
      .returning({ id: contractTerms.id });
    return c.json({ id: row?.id ?? "" }, 201);
  })

  // 条件を直す（入力ミスの修正用）。
  // TODO(0003): その条件で稼働を記録した月があれば 409 にする。稼働の記録（0003）を作るときに足す
  .patch("/:id/terms/:termsId", zValidator("json", termsSchema), async (c) => {
    const input = c.req.valid("json");
    const db = getDb(c.env);
    const contractId = c.req.param("id");
    const termsId = c.req.param("termsId");
    const [owned] = await db
      .select({ id: contractTerms.id })
      .from(contractTerms)
      .innerJoin(contracts, eq(contracts.id, contractTerms.contractId))
      .where(
        and(
          eq(contractTerms.id, termsId),
          eq(contractTerms.contractId, contractId),
          eq(contracts.ownerId, c.get("user").id),
        ),
      );
    if (!owned) return c.json({ error: "not_found" }, 404);

    const [dup] = await db
      .select({ id: contractTerms.id })
      .from(contractTerms)
      .where(
        and(
          eq(contractTerms.contractId, contractId),
          eq(contractTerms.effectiveFrom, input.effectiveFrom),
        ),
      );
    if (dup && dup.id !== termsId) return c.json({ error: "terms_month_exists" }, 409);

    await db.update(contractTerms).set(termsToRow(input)).where(eq(contractTerms.id, termsId));
    return c.json({ ok: true as const });
  })

  // 案件を削除（条件も消える）。
  // TODO(0003): 稼働の記録があれば削除せず 409 にする（終了日を入れて終了扱いにする）
  .delete("/:id", async (c) => {
    const deleted = await getDb(c.env)
      .delete(contracts)
      .where(and(eq(contracts.id, c.req.param("id")), eq(contracts.ownerId, c.get("user").id)))
      .returning({ id: contracts.id });
    if (deleted.length === 0) return c.json({ error: "not_found" }, 404);
    return c.json({ ok: true as const });
  });
