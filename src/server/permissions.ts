// 権限の判定はここに集める。画面で隠すだけでなく、API は必ずここを通す

type Subject = { id: string; role?: string | null };

export function isAdmin(user: Subject): boolean {
  return user.role === "admin";
}

/** 自分のリソース、または管理者なら操作できる */
export function canManage(user: Subject, ownerId: string): boolean {
  return isAdmin(user) || user.id === ownerId;
}
