import type { Meeting } from "@/types/meeting";
import type { PublicMeeting } from "@/lib/public-schedule";

export function mergeBusy(rows: Meeting[]) {
  const intervals = rows.map(row => ({ start: Date.parse(row.start), end: Date.parse(row.end) }))
    .filter(row => Number.isFinite(row.start) && Number.isFinite(row.end) && row.end > row.start)
    .sort((a,b) => a.start-b.start);
  const merged: {start: number; end: number}[] = [];
  for (const row of intervals) {
    const last = merged[merged.length-1];
    if (last && row.start <= last.end) last.end = Math.max(last.end, row.end);
    else merged.push({...row});
  }
  return merged;
}
export function displayRows(busy: Meeting[], details: PublicMeeting[]) {
  // The free/busy data is authoritative. Show named events only inside reported busy time.
  const blocks = mergeBusy(busy);
  const rows: {id: string; title: string; department: string; start: number; end: number}[] = [];
  for (const block of blocks) {
    let gaps = [block];
    for (const event of details) {
      const start = Math.max(block.start, Date.parse(event.start));
      const end = Math.min(block.end, Date.parse(event.end));
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
      rows.push({id: `${event.id}-${start}`, title: event.title || "Reserved", department: event.department === "Not disclosed" ? "" : event.department, start, end});
      gaps = gaps.flatMap(gap => {
        if (start >= gap.end || end <= gap.start) return [gap];
        const parts = [];
        if (start > gap.start) parts.push({start: gap.start,end:start});
        if (end < gap.end) parts.push({start:end,end:gap.end});
        return parts;
      });
    }
    for (const gap of gaps) rows.push({id:`busy-${gap.start}`, title:"Reserved", department:"", ...gap});
  }
  return rows.sort((a,b) => a.start-b.start || a.end-b.end);
}
export function countdown(target: number, now: number) {
  const seconds = Math.max(0, Math.ceil((target-now)/1000));
  return [Math.floor(seconds/3600), Math.floor(seconds/60)%60, seconds%60].map(value => String(value).padStart(2,"0")).join(":");
}