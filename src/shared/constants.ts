// フロントとバックで共有する定数。DB の列の値は Zod でも検証する（D1 は enum を強制しないため）

export const APP_NAME = "billtana";

/** 承認制: 新しいユーザーは pending。管理者が active（承認）か rejected（見送り）にする */
export const USER_STATUS_VALUES = ["pending", "active", "rejected"] as const;
export type UserStatus = (typeof USER_STATUS_VALUES)[number];

/** システム上の役割。権限の判定は src/server/permissions.ts に集める */
export const ROLE_VALUES = ["admin", "member"] as const;
export type Role = (typeof ROLE_VALUES)[number];

export const NOTE_TITLE_MAX = 100;
export const NOTE_BODY_MAX = 2000;
