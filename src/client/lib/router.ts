import { useEffect, useState } from "react";

// 小さなハッシュルーター（#/contracts/xxx）。画面が増えたらライブラリに置き換える

function current(): string {
  return window.location.hash.replace(/^#/, "") || "/";
}

export function useRoute(): string {
  const [path, setPath] = useState(current);
  useEffect(() => {
    const onChange = () => setPath(current());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return path;
}

export function navigate(path: string) {
  window.location.hash = path;
}
