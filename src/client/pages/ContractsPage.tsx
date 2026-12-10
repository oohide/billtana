import type { InferResponseType } from "hono/client";
import { useEffect, useState } from "react";
import { TermsSummary } from "../components/TermsSummary";
import { buttonClass, PageTitle } from "../components/ui";
import { api } from "../lib/api";
import { monthLabel } from "../lib/format";
import { navigate } from "../lib/router";

type List = InferResponseType<typeof api.contracts.$get, 200>;

export function ContractsPage() {
  const [data, setData] = useState<List | null>(null);

  useEffect(() => {
    void api.contracts.$get().then(async (res) => {
      if (res.ok) setData(await res.json());
    });
  }, []);

  return (
    <div className="space-y-4">
      <PageTitle
        action={
          <button type="button" className={buttonClass} onClick={() => navigate("/contracts/new")}>
            案件を登録
          </button>
        }
      >
        案件
      </PageTitle>

      {!data && <p className="text-muted">読み込み中…</p>}
      {data && data.contracts.length === 0 && (
        <p className="rounded-xl border border-dashed border-line bg-white p-6 text-center text-muted">
          まだ案件がありません。「案件を登録」から、取引先と契約条件を入れてください。
        </p>
      )}
      {data && data.contracts.length > 0 && (
        <>
          <p className="text-sm text-muted">{monthLabel(data.month)}の条件を表示しています</p>
          <ul className="divide-y divide-line rounded-xl border border-line bg-white">
            {data.contracts.map((c) => (
              <li key={c.id}>
                <a
                  href={`#/contracts/${c.id}`}
                  className={`block p-4 hover:bg-paper ${c.active ? "" : "opacity-60"}`}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-medium">{c.name}</p>
                    {!c.active && <span className="text-xs text-muted">終了</span>}
                  </div>
                  <p className="text-sm text-muted">
                    {c.clientName}・{c.startDate}〜{c.endDate ?? ""}
                  </p>
                  {c.currentTerms && (
                    <div className="mt-2">
                      <TermsSummary terms={c.currentTerms} />
                    </div>
                  )}
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
