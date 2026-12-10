import { formatMinutes } from "../../shared/settlement";

const yenFormat = new Intl.NumberFormat("ja-JP");

export function yen(n: number | null | undefined): string {
  return n === null || n === undefined ? "—" : `${yenFormat.format(n)}円`;
}

export function hours(minutes: number | null | undefined): string {
  return minutes === null || minutes === undefined ? "—" : `${formatMinutes(minutes)}h`;
}

/** 2026-10 → 2026年10月 */
export function monthLabel(month: string): string {
  const [y, m] = month.split("-");
  return `${y}年${Number(m)}月`;
}

/** YYYY-MM の翌月 */
export function nextMonth(month: string): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

/** 今日（端末のローカル日付）YYYY-MM-DD */
export function todayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
