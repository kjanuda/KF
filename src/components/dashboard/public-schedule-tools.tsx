"use client";
import { useEffect, useRef, useState } from "react";
import { CalendarDays, Download, X } from "lucide-react";
import type { Meeting } from "@/types/meeting";
import { dailyRange, fetchPublicSchedule, scheduleDate, scheduleDay, slotLabel, type PublicMeeting } from "@/lib/public-schedule";
import { calendarReservations } from "@/hooks/use-public-schedule";
import { downloadDailySchedule } from "@/lib/daily-schedule-pdf";
import s from "./public-schedule-tools.module.css";

export function PublicMeetingDialog({ selection, onClose }: { selection: Meeting; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [result, setResult] = useState<{ rows: PublicMeeting[]; failed: boolean } | null>(null);
  const { id, start, end } = selection;
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    async function load() {
      try {
        const rows = await fetchPublicSchedule({ start, end }, controller.signal);
        if (active) setResult({ rows: id.startsWith("public-") ? rows.filter(row => row.id === id) : rows, failed: false });
      } catch {
        if (active) setResult({ rows: [], failed: true });
      }
    }
    void load();
    return () => { active = false; controller.abort(); };
  }, [id, start, end]);
  return (
    <dialog ref={dialog} className={s.dialog} onCancel={(event) => { event.preventDefault(); onClose(); }} aria-labelledby="public-meeting-title">
      <div className={s.dialogHeader}>
        <div><span className={s.kicker}>KELLY FELDER / MEETSPACE</span><h2 id="public-meeting-title">Meeting details</h2></div>
        <button type="button" className={s.close} onClick={onClose} aria-label="Close meeting details"><X size={22}/></button>
      </div>
      <div className={s.dialogBody} aria-live="polite">
        <p className={s.caption}>Main Meeting Room · 2nd Ground Floor · Sri Lanka time</p>
        {!result ? <p>Loading meeting details…</p> : result.failed ? <p role="alert">Unable to confirm details. Please close and try again.</p> : !result.rows.length ? <p>This reservation may have changed, or no public details are available. Refresh the schedule.</p> : result.rows.map(row => (
          <article key={row.id} className={s.meeting}>
            <div className={s.meetingTitle}><span>ROOM RESERVATION</span><h3>{row.title}</h3></div>
            <dl className={s.facts}>
              <div><dt>Arranged by</dt><dd>{row.organizer}</dd></div>
              <div><dt>Department</dt><dd>{row.department}</dd></div>
              <div><dt>Date</dt><dd>{scheduleDate(row.start)}</dd></div>
              <div><dt>Time</dt><dd>{slotLabel(row.start, row.end)}</dd></div>
            </dl>
            <div className={s.agenda}><h4>Meeting agenda</h4><p>{row.agenda || "No public agenda provided."}</p></div>
          </article>
        ))}
      </div>
      <div className={s.dialogFooter}><button type="button" onClick={onClose} className={s.action}>Close</button></div>
    </dialog>
  );
}

export function DailyScheduleDownload({ suggestedDay }: { suggestedDay: string }) {
  const [chosenDay, setChosenDay] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const day = chosenDay || suggestedDay;
  async function download() {
    if (pending) return;
    setPending(true); setMessage("");
    try {
      const range = dailyRange(day);
      const query = new URLSearchParams(range);
      const [details, response] = await Promise.all([
        fetchPublicSchedule(range),
        fetch(`/api/availability?${query}`, { cache: "no-store" }),
      ]);
      const data = await response.json();
      if (!response.ok || data.success !== true || data.roomStatus?.["room-01"] !== "connected" || !Array.isArray(data.meetings)) throw new Error("Schedule not confirmed");
      const rows: PublicMeeting[] = calendarReservations(data.meetings.filter((item: Meeting) => item.roomId === "room-01"), details)
        .map(row => ({ ...row, agenda: "agenda" in row && typeof row.agenda === "string" ? row.agenda : "" }))
        .sort((a,b) => Date.parse(a.start) - Date.parse(b.start));
      await downloadDailySchedule(day, rows);
      setMessage("PDF downloaded. Print on A4 paper.");
    } catch { setMessage("Unable to generate a confirmed schedule. Please try again."); }
    finally { setPending(false); }
  }
  return (
    <div className={s.exportBox}>
      <div><span className={s.kicker}>ROOM NOTICE BOARD</span><h3>Daily timetable</h3><p>Download an A4 schedule for the meeting room entrance.</p></div>
      <div className={s.exportControls}>
        <label className={s.dateField}><CalendarDays size={17}/><span className={s.srOnly}>Timetable date</span><input type="date" value={day} onChange={event => setChosenDay(event.target.value)} required/></label>
        <button className={s.today} type="button" onClick={() => setChosenDay(scheduleDay(new Date()))}>Today</button>
        <button className={s.action} type="button" disabled={pending || !day} onClick={download}><Download size={17}/>{pending ? "Preparing PDF…" : "Download PDF"}</button>
      </div>
      {message && <p className={s.message} role="status">{message}</p>}
    </div>
  );
}