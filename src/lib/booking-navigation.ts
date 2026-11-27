export type BookingQuery = {
  date?: string | string[];
  startTime?: string | string[];
  endTime?: string | string[];
};

export type BookingDefaults = {
  date: string;
  startTime: string;
  endTime: string;
};

export function getBookingDefaults(query: BookingQuery): BookingDefaults {
  const empty = { date: "", startTime: "", endTime: "" };
  const date = typeof query.date === "string" ? query.date : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return empty;
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return empty;
  const start = typeof query.startTime === "string" ? query.startTime : "";
  const end = typeof query.endTime === "string" ? query.endTime : "";
  const pattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  if (!pattern.test(start) || !pattern.test(end) || start < "08:00" || end > "18:00" || start >= end) {
    return { ...empty, date };
  }
  return { date, startTime: start, endTime: end };
}

export function arrangeHref(query: BookingQuery) {
  const defaults = getBookingDefaults(query);
  const params = new URLSearchParams();
  if (defaults.date) params.set("date", defaults.date);
  if (defaults.startTime && defaults.endTime) {
    params.set("startTime", defaults.startTime);
    params.set("endTime", defaults.endTime);
  }
  const search = params.toString();
  return search ? `/arrange?${search}` : "/arrange";
}

export function safeBookingNext(value: unknown): string {
  if (value === "/my-bookings" || value === "/arrange") return value;
  if (typeof value !== "string" || !value.startsWith("/arrange?")) return "/";
  const params = new URLSearchParams(value.slice("/arrange?".length));
  return arrangeHref({
    date: params.get("date") ?? undefined,
    startTime: params.get("startTime") ?? undefined,
    endTime: params.get("endTime") ?? undefined,
  });
}