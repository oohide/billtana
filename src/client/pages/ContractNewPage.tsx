import type { InferResponseType } from "hono/client";
import { type FormEvent, useEffect, useState } from "react";
import { CLIENT_NAME_MAX, CONTRACT_NAME_MAX } from "../../shared/constants";
import { createContractSchema } from "../../shared/schemas";
import {
  draftToInput,
  emptyTermsDraft,
  type TermsDraft,
  TermsFields,
  termsErrors,
} from "../components/TermsFields";
import { buttonClass, Card, Field, inputClass, PageTitle, subButtonClass } from "../components/ui";
import { api } from "../lib/api";
import { todayLocal } from "../lib/format";
import { navigate } from "../lib/router";

type Clients = InferResponseType<typeof api.clients.$get, 200>["clients"];
const NEW_CLIENT = "__new__";

export function ContractNewPage() {
  const [clients, setClients] = useState<Clients>([]);
  const [clientId, setClientId] = useState("");
  const [newClientName, setNewClientName] = useState("");
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState(todayLocal());
  const [endDate, setEndDate] = useState("");
  const [note, setNote] = useState("");
  const [terms, setTerms] = useState<TermsDraft>(() => emptyTermsDraft(todayLocal().slice(0, 7)));
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void api.clients.$get({ query: {} }).then(async (res) => {
      if (!res.ok) return;
      const list = (await res.json()).clients;
      setClients(list);
      setClientId(list[0]?.id ?? NEW_CLIENT);
    });
  }, []);

  // 最初の条件は開始月から使う
  function onStartDate(v: string) {
    setStartDate(v);
    if (v.length === 10) setTerms((t) => ({ ...t, effectiveFrom: v.slice(0, 7) }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    setError(null);
    if (Object.keys(termsErrors(terms)).length > 0) return;
    if (clientId === NEW_CLIENT && newClientName.trim() === "") {
      setError("取引先の名前を入力してください。");
      return;
    }

    setSaving(true);
    try {
      let cid = clientId;
      if (clientId === NEW_CLIENT) {
        const res = await api.clients.$post({ json: { name: newClientName } });
        if (!res.ok) throw new Error("client");
        cid = (await res.json()).id;
      }
      const input = {
        clientId: cid,
        name,
        startDate,
        endDate: endDate === "" ? null : endDate,
        note,
        terms: draftToInput(terms),
      };
      const check = createContractSchema.safeParse(input);
      if (!check.success) {
        setError(check.error.issues[0]?.message ?? "入力内容を確かめてください。");
        return;
      }
      const res = await api.contracts.$post({ json: input });
      if (!res.ok) throw new Error("contract");
      navigate(`/contracts/${(await res.json()).id}`);
    } catch {
      setError("保存できませんでした。入力内容を確かめて、もう一度お試しください。");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <PageTitle>案件を登録</PageTitle>

      <Card className="space-y-4">
        <h3 className="font-medium">取引先</h3>
        <Field label="取引先">
          <select
            className={inputClass}
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
          >
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value={NEW_CLIENT}>＋ 新しい取引先を登録する</option>
          </select>
        </Field>
        {clientId === NEW_CLIENT && (
          <Field
            label="取引先の正式名称"
            hint="請求書の宛名に使います。担当者などは「取引先」の画面であとから入れられます。"
          >
            <input
              className={inputClass}
              maxLength={CLIENT_NAME_MAX}
              value={newClientName}
              onChange={(e) => setNewClientName(e.target.value)}
              placeholder="株式会社サンプル"
            />
          </Field>
        )}
      </Card>

      <Card className="space-y-4">
        <h3 className="font-medium">基本情報</h3>
        <Field label="案件名">
          <input
            className={inputClass}
            maxLength={CONTRACT_NAME_MAX}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="決済基盤のバックエンド開発"
            required
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="開始日">
            <input
              type="date"
              className={inputClass}
              value={startDate}
              onChange={(e) => onStartDate(e.target.value)}
              required
            />
          </Field>
          <Field label="終了日" hint="決まっていなければ空のままにします">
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
      </Card>

      <Card className="space-y-4">
        <h3 className="font-medium">契約条件</h3>
        <TermsFields draft={terms} onChange={setTerms} showErrors={submitted} lockEffectiveFrom />
      </Card>

      {error && <p className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-3">
        <button type="submit" className={buttonClass} disabled={saving}>
          登録する
        </button>
        <button type="button" className={subButtonClass} onClick={() => navigate("/")}>
          戻る
        </button>
      </div>
    </form>
  );
}
