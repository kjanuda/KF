"use client";
import { useEffect, useState } from "react";
import { fetchPublicSchedule, type PublicMeeting, type ScheduleRange } from "@/lib/public-schedule";
import type { Meeting } from "@/types/meeting";

export function usePublicSchedule(range: ScheduleRange | null) {
  const start = range?.start ?? "", end = range?.end ?? "";
  const key = `${start}/${end}`;
  const [result, setResult] = useState<{ key: string; rows: PublicMeeting[]; ok: boolean } | null>(null);
  useEffect(() => {
    if (!start || !end) return;
    const controller = new AbortController();
    let active = true, pending = false;
    async function refresh() {
      if (pending) return;
      pending = true;
      try {
        const rows = await fetchPublicSchedule({ start, end }, controller.signal);
        if (active) setResult({ key, rows, ok: true });
      } catch {
        if (active) setResult({ key, rows: [], ok: false });
      } finally { pending = false; }
    }
    void refresh();
    const timer = setInterval(refresh, 30000);
    return () => { active = false; controller.abort(); clearInterval(timer); };
  }, [start, end, key]);
  return result?.key === key && result.ok ? result.rows : null;
}

// Keep any busy intervals not accounted for by the event list; do not hide occupied time.
export function calendarReservations(busy: Meeting[], details: PublicMeeting[] | null): Meeting[] {
  if (!details) return busy;
  const remainder: Meeting[] = [];
  for (const slot of busy) {
    let ranges = [[Date.parse(slot.start), Date.parse(slot.end)]];
    for (const event of details) {
      const a = Date.parse(event.start), b = Date.parse(event.end);
      ranges = ranges.flatMap(([start, end]) => {
        if (b <= start || a >= end) return [[start, end]];
        const parts: number[][] = [];
        if (a > start) parts.push([start, a]);
        if (b < end) parts.push([b, end]);
        return parts;
      });
    }
    for (const [start, end] of ranges) remainder.push({ ...slot, id: `${slot.id}-${start}`, start: new Date(start).toISOString(), end: new Date(end).toISOString() });
  }
  return [...details, ...remainder];
}