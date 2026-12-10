import { APP_NAME } from "../shared/constants";
import { authClient } from "./lib/api";
import { useRoute } from "./lib/router";
import { ClientsPage } from "./pages/ClientsPage";
import { ContractDetailPage } from "./pages/ContractDetailPage";
import { ContractNewPage } from "./pages/ContractNewPage";
import { ContractsPage } from "./pages/ContractsPage";

export function App() {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) return <Centered>読み込み中…</Centered>;
  if (!session) return <SignIn />;
  if (session.user.status !== "active") return <Waiting status={session.user.status} />;
  return <Shell userName={session.user.name} />;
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

function Shell({ userName }: { userName: string }) {
  const path = useRoute();
  const detail = path.match(/^\/contracts\/([^/]+)$/);

  let page: React.ReactNode;
  if (path === "/contracts/new") page = <ContractNewPage />;
  else if (detail?.[1]) page = <ContractDetailPage key={detail[1]} id={detail[1]} />;
  else if (path === "/clients") page = <ClientsPage />;
  else page = <ContractsPage />;

  const tab = (href: string, label: string, active: boolean) => (
    <a
      href={href}
      className={`rounded-md px-3 py-1.5 text-sm ${active ? "bg-accent-soft font-medium text-accent" : "text-muted"}`}
    >
      {label}
    </a>
  );

  return (
    <main className="mx-auto max-w-3xl p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold">{APP_NAME}</h1>
        <nav className="flex gap-1">
          {tab("#/", "案件", path === "/" || path.startsWith("/contracts"))}
          {tab("#/clients", "取引先", path === "/clients")}
        </nav>
        <div className="flex items-center gap-3 text-sm text-muted">
          <span>{userName}</span>
          <SignOutButton />
        </div>
      </header>
      <div className="mt-6">{page}</div>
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
