// 機微な値のアプリ層暗号化。DB が漏れても、鍵がなければ中身は読めない。
// - AES-256-GCM（Web Crypto）。鍵は DATA_ENCRYPTION_KEY（32バイトを base64 で表したもの）。環境ごとに別の鍵
// - 保存形式: v1:<iv(base64)>:<暗号文(base64)>。先頭の v1 は鍵のバージョン（ローテーション用）
// - 鍵の管理手順は docs/runbooks/encryption-key.md

const VERSION = "v1";

export class EncryptionUnavailableError extends Error {
  constructor() {
    super("DATA_ENCRYPTION_KEY が設定されていません");
  }
}

// 同じ isolate の中では鍵の import を1回にする
const keyCache = new Map<string, Promise<CryptoKey>>();

function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function toBase64(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function getKey(rawKey: string | undefined): Promise<CryptoKey> {
  if (!rawKey) throw new EncryptionUnavailableError();
  let key = keyCache.get(rawKey);
  if (!key) {
    const bytes = fromBase64(rawKey);
    if (bytes.length !== 32) {
      throw new Error("DATA_ENCRYPTION_KEY は 32 バイト（base64）にしてください");
    }
    key = crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
    keyCache.set(rawKey, key);
  }
  return key;
}

/** 暗号化する。空文字・null は暗号化せずに null を返す */
export async function encryptText(
  rawKey: string | undefined,
  plain: string | null,
): Promise<string | null> {
  if (plain === null || plain === "") return null;
  const key = await getKey(rawKey);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(plain),
  );
  return `${VERSION}:${toBase64(iv)}:${toBase64(new Uint8Array(cipher))}`;
}

/** 復号する。鍵がない・形式が違う・改ざんされている場合は例外を投げる。画面表示には decryptOrNull を使う */
export async function decryptText(
  rawKey: string | undefined,
  stored: string | null,
): Promise<string | null> {
  if (stored === null || stored === "") return null;
  const [version, ivB64, cipherB64] = stored.split(":");
  if (version !== VERSION || !ivB64 || !cipherB64) throw new Error("未対応の暗号化形式です");
  const key = await getKey(rawKey);
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(ivB64) },
    key,
    fromBase64(cipherB64),
  );
  return new TextDecoder().decode(plain);
}

/** 復号できないときは null を返す。ログには値を出さない */
export async function decryptOrNull(
  rawKey: string | undefined,
  stored: string | null,
): Promise<string | null> {
  try {
    return await decryptText(rawKey, stored);
  } catch (e) {
    console.error("decrypt failed:", e instanceof Error ? e.message : "unknown");
    return null;
  }
}
