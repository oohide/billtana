import type { InferResponseType } from "hono/client";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import type { TermsView } from "../../server/terms";
import { BILLING_TYPE_LABELS } from "../../shared/constants";
import {
  draftFromTerms,
  draftToInput,
  type TermsDraft,
  TermsFields,
  termsErrors,
} from "../components/TermsFields";
import { termsHeadline } from "../components/TermsSummary";
import { buttonClass, Card, Field, inputClass, PageTitle, subButtonClass } from "../components/ui";
import { api } from "../lib/api";
import { monthLabel, nextMonth, todayLocal, yen } from "../lib/format";
import { navigate } from "../lib/router";

type Detail = InferResponseType<(typeof api.contracts)[":id"]["$get"], 200>;

// 条件の編集: 新しい月から足す（add）か、保存済みの条件を直す（fix）
type TermsEditor = { mode: "add" } | { mode: "fix"; termsId: string };

export function ContractDetailPage({ id }: { id: string }) {
  const [data, setData] = useState<Detail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [editingInfo, setEditingInfo] = useState(false);
  const [editor, setEditor] = useState<TermsEditor | null>(null);
  const [draft, setDraft] = useState<TermsDraft | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await api.contracts[":id"].$get({ param: { id } });
    if (res.status === 404) setNotFound(true);
    if (res.ok) setData((await res.json()) as Detail);
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (notFound) return <p className="text-muted">この案件は見つかりませんでした。</p>;
  if (!data) return <p className="text-muted">読み込み中…</p>;

  const latest = data.terms.at(-1);

  function openAdd() {
    if (!latest) return;
    const thisMonth = todayLocal().slice(0, 7);
    // 最新の条件の翌月か、来月の遅いほう（YYYY-MM は文字列の順で比べられる）
    const base = [latest.effectiveFrom, thisMonth].sort()[1] ?? thisMonth;
    const from = nextMonth(base);
    setDraft(draftFromTerms(latest, from));
    setEditor({ mode: "add" });
    setSubmitted(false);
    setError(null);
  }

  function openFix(t: TermsView) {
    setDraft(draftFromTerms(t));
    setEditor({ mode: "fix", termsId: t.id });
    setSubmitted(false);
    setError(null);
  }

  async function saveTerms(e: FormEvent) {
    e.preventDefault();
    if (!draft || !editor) return;
    setSubmitted(true);
    if (Object.keys(termsErrors(draft)).length > 0) return;
    const json = draftToInput(draft);
    const res =
      editor.mode === "add"
        ? await api.contracts[":id"].terms.$post({ param: { id }, json })
        : await api.contracts[":id"].terms[":termsId"].$patch({
            param: { id, termsId: editor.termsId },
            json,
          });
    if (res.status === 409) {
      setError("その月から始まる条件がすでにあります。その条件を「修正」してください。");
      return;
    }
    if (!res.ok) {
      setError("保存できませんでした。入力内容を確かめてください。");
      return;
    }
    setEditor(null);
    await load();
  }

  async function onDelete() {
    if (!window.confirm("この案件と契約条件を削除します。よろしいですか？")) return;
    const res = await api.contracts[":id"].$delete({ param: { id } });
    if (res.ok) navigate("/");
  }

  return (
    <div className="space-y-4">
      <a href="#/" className="text-sm text-muted underline">
        ← 案件の一覧
      </a>
      <PageTitle>{data.name}</PageTitle>

      {editingInfo ? (
        <InfoForm
          data={data}
          onDone={async (saved) => {
            setEditingInfo(false);
            if (saved) await load();
          }}
        />
      ) : (
        <Card className="space-y-2">
          <dl className="grid grid-cols-[6rem_1fr] gap-y-1 text-sm">
            <dt className="text-muted">取引先</dt>
            <dd>{data.clientName}</dd>
            <dt className="text-muted">期間</dt>
            <dd>
              {data.startDate} 〜 {data.endDate ?? "継続中"}
            </dd>
            {data.note && (
              <>
                <dt className="text-muted">メモ</dt>
                <dd className="whitespace-pre-wrap">{data.note}</dd>
              </>
            )}
          </dl>
          <div className="flex gap-3 pt-2">
            <button type="button" className={subButtonClass} onClick={() => setEditingInfo(true)}>
              基本情報を編集
            </button>
            <button type="button" className="text-sm text-muted underline" onClick={onDelete}>
              削除
            </button>
          </div>
        </Card>
      )}

      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-medium">契約条件の履歴</h3>
          {!editor && (
            <button type="button" className={subButtonClass} onClick={openAdd}>
              条件を変更する
            </button>
          )}
        </div>
        <ul className="divide-y divide-line">
          {[...data.terms].reverse().map((t) => (
            <li key={t.id} className="flex items-start justify-between gap-3 py-3 text-sm">
              <div>
                <p className="font-medium">{monthLabel(t.effectiveFrom)}から</p>
                <p>
                  <span className="text-muted">{BILLING_TYPE_LABELS[t.billingType]}</span>{" "}
                  {termsHeadline(t)}
                </p>
                {t.rates && (
                  <p className="text-muted">
                    超過 {yen(t.rates.excessRate)}／h・控除 {yen(t.rates.deductionRate)}／h
                  </p>
                )}
              </div>
              {!editor && (
                <button
                  type="button"
                  className="shrink-0 text-muted underline"
                  onClick={() => openFix(t)}
                >
                  修正
                </button>
              )}
            </li>
          ))}
        </ul>

        {editor && draft && (
          <form onSubmit={saveTerms} className="space-y-4 border-t border-line pt-4">
            <p className="text-sm text-muted">
              {editor.mode === "add"
                ? "新しい条件を、適用開始月から使います。それより前の月の計算は変わりません。"
                : "入力ミスを直します。この条件を使う月の計算が変わります。"}
            </p>
            <TermsFields draft={draft} onChange={setDraft} showErrors={submitted} />
            {error && <p className="text-sm text-red-700">{error}</p>}
            <div className="flex gap-3">
              <button type="submit" className={buttonClass}>
                保存する
              </button>
              <button type="button" className={subButtonClass} onClick={() => setEditor(null)}>
                やめる
              </button>
            </div>
          </form>
        )}
      </Card>
    </div>
  );
}

function InfoForm({ data, onDone }: { data: Detail; onDone: (saved: boolean) => void }) {
  const [name, setName] = useState(data.name);
  const [startDate, setStartDate] = useState(data.startDate);
  const [endDate, setEndDate] = useState(data.endDate ?? "");
  const [note, setNote] = useState(data.note);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const res = await api.contracts[":id"].$patch({
      param: { id: data.id },
      json: { name, startDate, endDate: endDate === "" ? null : endDate, note },
    });
    if (!res.ok) {
      setError("保存できませんでした。終了日は開始日以降にしてください。");
      return;
    }
    onDone(true);
  }

  return (
    <Card>
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="案件名">
          <input
            className={inputClass}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="開始日">
            <input
              type="date"
              className={inputClass}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              required
            />
          </Field>
          <Field label="終了日" hint="案件が終わったら入れます">
            <input
              type="date"
              className={inputClass}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </Field>
        </div>
        <Field label="メモ">
          <textarea
            className={inputClass}
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
        {error && <p className="text-sm text-red-700">{error}</p>}
        <div className="flex gap-3">
          <button type="submit" className={buttonClass}>
            保存する
          </button>
          <button type="button" className={subButtonClass} onClick={() => onDone(false)}>
            やめる
          </button>
        </div>
      </form>
    </Card>
  );
}
