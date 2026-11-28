import type { Meeting } from "@/types/meeting";

export interface PublicMeeting extends Meeting {
  agenda: string;
}
export type ScheduleRange = { start: string; end: string };
const zone = "Asia/Colombo";
export const scheduleDay = (date: Date) => new Date(date.getTime() + 330 * 60000).toISOString().slice(0, 10);
export function dailyRange(day: string): ScheduleRange {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error("Invalid date");
  const start = new Date(`${day}T00:00:00+05:30`);
  if (!Number.isFinite(start.getTime()) || scheduleDay(start) !== day) throw new Error("Invalid date");
  return { start: start.toISOString(), end: new Date(start.getTime() + 86400000).toISOString() };
}
export const scheduleTime = (value: string) => new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", timeZone: zone }).format(new Date(value));
export const scheduleDate = (value: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "full", timeZone: zone }).format(new Date(value));
export function slotLabel(start: string, end: string) {
  return scheduleDay(new Date(start)) === scheduleDay(new Date(end))
    ? `${scheduleTime(start)} – ${scheduleTime(end)}`
    : `${scheduleDate(start)} ${scheduleTime(start)} – ${scheduleDate(end)} ${scheduleTime(end)}`;
}
export async function fetchPublicSchedule(range: ScheduleRange, signal?: AbortSignal): Promise<PublicMeeting[]> {
  const params = new URLSearchParams(range);
  const res = await fetch(`/api/public-schedule?${params}`, { cache: "no-store", signal });
  const data = await res.json();
  if (!res.ok || data.success !== true || !Array.isArray(data.meetings)) throw new Error("Unable to load meeting details");
  return data.meetings;
}