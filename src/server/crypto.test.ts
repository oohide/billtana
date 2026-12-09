import { describe, expect, it } from "vitest";
import { decryptOrNull, decryptText, EncryptionUnavailableError, encryptText } from "./crypto";

const key = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));
const otherKey = btoa(String.fromCharCode(...new Uint8Array(32).fill(9)));

describe("crypto", () => {
  it("暗号化した値を同じ鍵で復号できる", async () => {
    const stored = await encryptText(key, "秘密のメモ");
    expect(stored).toMatch(/^v1:/);
    expect(await decryptText(key, stored)).toBe("秘密のメモ");
  });

  it("同じ平文でも毎回違う暗号文になる（IV がランダム）", async () => {
    expect(await encryptText(key, "a")).not.toBe(await encryptText(key, "a"));
  });

  it("空文字と null は暗号化しない", async () => {
    expect(await encryptText(key, "")).toBeNull();
    expect(await encryptText(key, null)).toBeNull();
  });

  it("鍵がなければ EncryptionUnavailableError", async () => {
    await expect(encryptText(undefined, "a")).rejects.toBeInstanceOf(EncryptionUnavailableError);
  });

  it("別の鍵では復号できず、decryptOrNull は null を返す", async () => {
    const stored = await encryptText(key, "a");
    await expect(decryptText(otherKey, stored)).rejects.toThrow();
    expect(await decryptOrNull(otherKey, stored)).toBeNull();
  });
});
