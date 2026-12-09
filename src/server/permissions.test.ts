import { describe, expect, it } from "vitest";
import { canManage, isAdmin } from "./permissions";

describe("permissions", () => {
  const member = { id: "u1", role: "member" };
  const admin = { id: "u2", role: "admin" };

  it("管理者だけが isAdmin", () => {
    expect(isAdmin(admin)).toBe(true);
    expect(isAdmin(member)).toBe(false);
  });

  it("自分のリソースか管理者なら操作できる", () => {
    expect(canManage(member, "u1")).toBe(true);
    expect(canManage(member, "u3")).toBe(false);
    expect(canManage(admin, "u3")).toBe(true);
  });
});
