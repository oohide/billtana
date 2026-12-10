import type { InferResponseType } from "hono/client";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import {
  CLIENT_NAME_MAX,
  HONORIFIC_LABELS,
  HONORIFIC_VALUES,
  type Honorific,
} from "../../shared/constants";
import { buttonClass, Card, Field, inputClass, PageTitle, subButtonClass } from "../components/ui";
import { api } from "../lib/api";

type Clients = InferResponseType<typeof api.clients.$get, 200>["clients"];
type Draft = {
  name: string;
  honorific: Honorific;
  contactName: string;
  contactEmail: string;
  note: string;
};
const emptyDraft: Draft = {
  name: "",
  honorific: "onchu",
  contactName: "",
  contactEmail: "",
  note: "",
};

export function ClientsPage() {
  const [clients, setClients] = useState<Clients | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  // null: 閉じている / "new": 新規 / それ以外: 編集中の取引先 ID
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await api.clients.$get({ query: showArchived ? { archived: "true" } : {} });
    if (res.ok) setClients((await res.json()).clients);
  }, [showArchived]);

  useEffect(() => {
    void load();
  }, [load]);

  async function openEdit(id: string) {
    setError(null);
    const res = await api.clients[":id"].$get({ param: { id } });
    if (!res.ok) return;
    const c = await res.json();
    setDraft({
      name: c.name,
      honorific: c.honorific,
      contactName: c.contact?.name ?? "",
      contactEmail: c.contact?.email ?? "",
      note: c.note,
    });
    setEditing(id);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const json = {
      name: draft.name,
      honorific: draft.honorific,
      contact: { name: draft.contactName, email: draft.contactEmail },
      note: draft.note,
    };
    const res =
      editing === "new"
        ? await api.clients.$post({ json })
        : await api.clients[":id"].$patch({ param: { id: editing ?? "" }, json });
    if (!res.ok) {
      setError("保存できませんでした。メールアドレスの形などを確かめてください。");
      return;
    }
    setEditing(null);
    await load();
  }

  async function toggleArchive(id: string, archived: boolean) {
    const res = archived
      ? await api.clients[":id"].unarchive.$post({ param: { id } })
      : await api.clients[":id"].archive.$post({ param: { id } });
    if (res.ok) await load();
  }

  return (
    <div className="space-y-4">
      <PageTitle
        action={
          editing === null && (
            <button
              type="button"
              className={buttonClass}
              onClick={() => {
                setDraft(emptyDraft);
                setError(null);
                setEditing("new");
              }}
            >
              取引先を登録
            </button>
          )
        }
      >
        取引先
      </PageTitle>

      {editing !== null && (
        <Card>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
              <Field label="正式名称" hint="請求書の宛名に使います">
                <input
                  className={inputClass}
                  maxLength={CLIENT_NAME_MAX}
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  required
                />
              </Field>
              <Field label="敬称">
                <select
                  className={inputClass}
                  value={draft.honorific}
                  onChange={(e) => setDraft({ ...draft, honorific: e.target.value as Honorific })}
                >
                  {HONORIFIC_VALUES.map((v) => (
                    <option key={v} value={v}>
                      {HONORIFIC_LABELS[v]}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="担当者の氏名" hint="暗号化して保存します">
                <input
                  className={inputClass}
                  value={draft.contactName}
                  onChange={(e) => setDraft({ ...draft, contactName: e.target.value })}
                />
              </Field>
              <Field label="担当者のメール">
                <input
                  type="email"
                  className={inputClass}
                  value={draft.contactEmail}
                  onChange={(e) => setDraft({ ...draft, contactEmail: e.target.value })}
                />
              </Field>
            </div>
            <Field label="メモ">
              <textarea
                className={inputClass}
                rows={2}
                value={draft.note}
                onChange={(e) => setDraft({ ...draft, note: e.target.value })}
              />
            </Field>
            {error && <p className="text-sm text-red-700">{error}</p>}
            <div className="flex gap-3">
              <button type="submit" className={buttonClass}>
                保存する
              </button>
              <button type="button" className={subButtonClass} onClick={() => setEditing(null)}>
                やめる
              </button>
            </div>
          </form>
        </Card>
      )}

      <label className="flex items-center gap-2 text-sm text-muted">
        <input
          type="checkbox"
          checked={showArchived}
          onChange={(e) => setShowArchived(e.target.checked)}
        />
        アーカイブした取引先も表示する
      </label>

      {clients && clients.length === 0 && (
        <p className="rounded-xl border border-dashed border-line bg-white p-6 text-center text-muted">
          まだ取引先がありません。
        </p>
      )}
      {clients && clients.length > 0 && (
        <ul className="divide-y divide-line rounded-xl border border-line bg-white">
          {clients.map((c) => (
            <li
              key={c.id}
              className={`flex items-center justify-between gap-3 p-4 ${c.archivedAt ? "opacity-60" : ""}`}
            >
              <p className="font-medium">
                {c.name} <span className="text-sm text-muted">{HONORIFIC_LABELS[c.honorific]}</span>
              </p>
              <div className="flex shrink-0 gap-3 text-sm">
                <button
                  type="button"
                  className="text-muted underline"
                  onClick={() => openEdit(c.id)}
                >
                  編集
                </button>
                <button
                  type="button"
                  className="text-muted underline"
                  onClick={() => toggleArchive(c.id, c.archivedAt !== null)}
                >
                  {c.archivedAt ? "戻す" : "アーカイブ"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
