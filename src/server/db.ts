import { drizzle } from "drizzle-orm/d1";
import * as schema from "../../drizzle/schema";
import type { Bindings } from "./env";

// 注意: db.batch([...]) に「JOIN して同じ名前の列（id・name など）を含む SELECT」を入れると、
// D1 の結果が列名のオブジェクトで返るため値がずれる。そうしたクエリは batch の外で実行する
export function getDb(env: Bindings) {
  return drizzle(env.DB, { schema });
}
export type Db = ReturnType<typeof getDb>;
