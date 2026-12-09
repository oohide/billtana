import { type FormEvent, useCallback, useEffect, useState } from "react";
import { APP_NAME, NOTE_TITLE_MAX } from "../shared/constants";
import { api, authClient } from "./lib/api";

type Note = { id: string; title: string; updatedAt: number };

export function App() {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) return <Centered>読み込み中…</Centered>;
  if (!session) return <SignIn />;
  if (session.user.status !== "active") return <Waiting status={session.user.status} />;
  return <Notes userName={session.user.name} />;
}

function SignIn() {
  return (
    <Centered>
      <h1 className="text-2xl font-bold">{APP_NAME}</h1>
      <button
        type="button"
        className="mt-6 rounded-lg bg-accent px-5 py-3 font-medium text-white"
        onClick={() => authClient.signIn.social({ provider: "google", callbackURL: "/" })}
      >
        Google でログイン
      </button>
    </Centered>
  );
}

function Waiting({ status }: { status: string }) {
  return (
    <Centered>
      <p>
        {status === "rejected"
          ? "このアカウントは利用できません。"
          : "管理者の承認をお待ちください。承認されると使えるようになります。"}
      </p>
      <SignOutButton />
    </Centered>
  );
}

function Notes({ userName }: { userName: string }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await api.notes.$get();
    if (res.ok) setNotes((await res.json()).notes);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await api.notes.$post({ json: { title, body } });
    if (!res.ok) {
      setError("保存できませんでした。入力内容を確かめてください。");
      return;
    }
    setTitle("");
    setBody("");
    await load();
  }

  async function onDelete(id: string) {
    await api.notes[":id"].$delete({ param: { id } });
    await load();
  }

  return (
    <main className="mx-auto max-w-2xl p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-bold">{APP_NAME}</h1>
        <div className="flex items-center gap-3 text-sm text-muted">
          <span>{userName}</span>
          <SignOutButton />
        </div>
      </header>

      <form
        onSubmit={onSubmit}
        className="mt-6 space-y-3 rounded-xl border border-line bg-white p-4"
      >
        <input
          className="w-full rounded-md border border-line px-3 py-2"
          placeholder="タイトル"
          maxLength={NOTE_TITLE_MAX}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
        <textarea
          className="w-full rounded-md border border-line px-3 py-2"
          placeholder="本文（暗号化して保存されます）"
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        {error && <p className="text-sm text-red-700">{error}</p>}
        <button type="submit" className="rounded-md bg-accent px-4 py-2 text-white">
          追加
        </button>
      </form>

      <ul className="mt-6 divide-y divide-line rounded-xl border border-line bg-white">
        {notes.length === 0 && <li className="p-4 text-muted">メモはまだありません。</li>}
        {notes.map((n) => (
          <li key={n.id} className="flex items-center justify-between p-4">
            <div>
              <p className="font-medium">{n.title}</p>
              <p className="text-sm text-muted">{new Date(n.updatedAt).toLocaleString()}</p>
            </div>
            <button
              type="button"
              className="text-sm text-muted underline"
              onClick={() => onDelete(n.id)}
            >
              削除
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}

function SignOutButton() {
  return (
    <button
      type="button"
      className="text-sm underline"
      onClick={() => authClient.signOut().then(() => window.location.reload())}
    >
      ログアウト
    </button>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
      {children}
    </div>
  );
}
