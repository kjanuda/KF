"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Maximize, Wifi, WifiOff, Clock, CheckCircle2, CalendarDays } from "lucide-react";
import { dailyRange, scheduleDay, scheduleDate, scheduleTime, fetchPublicSchedule, type PublicMeeting } from "@/lib/public-schedule";
import type { Meeting } from "@/types/meeting";
import { mergeBusy, displayRows, countdown } from "./display-model";
import s from "./room-display.module.css";

const zone = "Asia/Colombo";
const refreshMs = 30000;
const freshMs = 65000;
const dateTime = new Intl.DateTimeFormat("en-GB", {timeZone:zone, hour:"2-digit",minute:"2-digit", hourCycle:"h23"});
type Snapshot = { day: string; busy: Meeting[]; details: PublicMeeting[]; syncedAt: number; ok: boolean };
function subscribeOnline(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {window.removeEventListener("online", callback);window.removeEventListener("offline", callback);};
}
const getOnline = () => navigator.onLine;
const getServerOnline = () => true;

async function fetchBusy(start: string, end: string, signal: AbortSignal): Promise<Meeting[]> {
  const response = await fetch(`/api/availability?${new URLSearchParams({start,end})}`, {cache:"no-store", signal});
  const data = await response.json();
  if (!response.ok || data.success !== true || data.roomStatus?.["room-01"] !== "connected" || !Array.isArray(data.meetings)) throw new Error("Availability unavailable");
  const rows: Meeting[] = data.meetings.filter((row: Meeting) => row.roomId === "room-01");
  if (rows.some(row => !Number.isFinite(Date.parse(row.start)) || !Number.isFinite(Date.parse(row.end)) || Date.parse(row.end)<=Date.parse(row.start))) throw new Error("Invalid availability");
  return rows;
}

export default function RoomDisplay() {
  const [now, setNow] = useState<number | null>(null);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [fullError,setFullError] = useState("");
  const online = useSyncExternalStore(subscribeOnline,getOnline,getServerOnline);
  const day = now === null ? "" : scheduleDay(new Date(now));
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const initial = window.setTimeout(tick,0);
    const timer = window.setInterval(tick,1000);
    return () => {window.clearTimeout(initial);window.clearInterval(timer);};
  },[]);
  useEffect(() => {
    if (!day || !online) return;
    const range = dailyRange(day);
    let active = true;
    let inFlight: AbortController | null = null;
    async function refresh() {
      if (inFlight) return;
      const controller = new AbortController();
      inFlight = controller;
      const timeout = window.setTimeout(() => controller.abort(),12000);
      try {
        const [availability, details] = await Promise.allSettled([
          fetchBusy(range.start,range.end,controller.signal),
          fetchPublicSchedule(range,controller.signal),
        ]);
        if (!active) return;
        if (availability.status !== "fulfilled") throw new Error("Availability unavailable");
        setSnapshot({day,busy:availability.value,details:details.status === "fulfilled" ? details.value : [],syncedAt:Date.now(),ok:true});
      } catch {
        if (active) setSnapshot({day,busy:[],details:[],syncedAt:Date.now(),ok:false});
      } finally {window.clearTimeout(timeout);inFlight=null;}
    }
    void refresh();
    const timer = window.setInterval(refresh,refreshMs);
    const visible = () => {if (document.visibilityState === "visible") void refresh();};
    document.addEventListener("visibilitychange",visible);
    return () => {active=false;inFlight?.abort();window.clearInterval(timer);document.removeEventListener("visibilitychange",visible);};
  },[day,online]);

  const current = now ?? 0;
  const known = online && now !== null && snapshot?.day === day && snapshot.ok && current-snapshot.syncedAt <= freshMs;
  const blocks = known ? mergeBusy(snapshot.busy) : [];
  const occupied = blocks.find(block => block.start <= current && current < block.end);
  const next = blocks.find(block => block.start > current);
  const localTime = now === null ? "" : dateTime.format(new Date(now));
  const outside = localTime < "08:00" || localTime >= "18:00";
  const status = !known ? "unknown" : occupied ? "busy" : outside ? "closed" : "free";
  const rows = known ? displayRows(snapshot.busy,snapshot.details).filter(row => row.end > current) : [];
  const activeRows = rows.filter(row => row.start <= current && row.end > current);
  const upcoming = rows.filter(row => row.start > current);
  const label = status === "busy" ? "OCCUPIED" : status === "free" ? "AVAILABLE" : status === "closed" ? "CLOSED" : "STATUS UNKNOWN";
  const waiting = online && (!snapshot || snapshot.day !== day);
  const limit = day ? Date.parse(dailyRange(day).end) : 0;
  const throughMidnight = Boolean(occupied && occupied.end >= limit);
  const target = occupied && !throughMidnight ? occupied.end : status === "free" ? next?.start : undefined;
  async function toggleFullscreen() {
    try {
      setFullError("");
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      else setFullError("Use your browser or kiosk app for fullscreen mode.");
    } catch {setFullError("Fullscreen unavailable. Use your kiosk app settings.");}
  }
  return (
    <main className={s.display} data-status={status}>
      <header className={s.header}>
        <div className={s.brand}><Image src="/kelly-felder-meetspace.png" alt="Kelly Felder" width={360} height={40} unoptimized priority/><span>MEETSPACE / ROOM DISPLAY</span></div>
        <div className={s.room}><h1>Main Meeting Room</h1><p>2nd Ground Floor</p></div>
        <div className={s.clock}><strong>{now === null ? "--:--" : scheduleTime(new Date(now).toISOString())}</strong><span>{now === null ? "Sri Lanka time" : scheduleDate(new Date(now).toISOString())}</span></div>
      </header>
      <div className={s.grid}>
        <section className={s.hero} aria-label="Live reservation status">
          <div className={s.tag}><span/> LIVE ROOM STATUS</div>
          <div className={s.statusIcon}>{status === "free" ? <CheckCircle2/> : status === "unknown" ? <WifiOff/> : <Clock/>}</div>
          <h2>{label}</h2>
          <p className={s.statusMessage}>{status === "busy" ? "A reservation is in progress" : status === "free" ? "No current reservation" : status === "closed" ? "Outside booking hours" : waiting ? "Checking calendar availability…" : "Connection unavailable or data expired"}</p>
          {status === "busy" && <div className={s.currentMeeting}>{activeRows.length === 1 ? <><strong>{activeRows[0].title}</strong>{activeRows[0].department && <span>{activeRows[0].department}</span>}</> : <strong>{activeRows.length > 1 ? "Multiple active reservations" : "Reserved"}</strong>}</div>}
          {target !== undefined ? <div className={s.countdown}><p>{status === "busy" ? "Expected free at" : "Next reservation at"} {scheduleTime(new Date(target).toISOString())}</p><strong>{countdown(target,current)}</strong><span>{status === "busy" ? "Remaining reserved time" : "Time until next reservation"}</span></div> : <div className={s.notice}>{status === "unknown" ? "Do not assume the room is free." : status === "busy" && throughMidnight ? "Reserved through the end of today." : status === "closed" ? "Booking hours: 08:00 AM – 06:00 PM" : "No further reservations reported today."}</div>}
        </section>
        <aside className={s.side}>
          <section className={s.schedule}><div className={s.sectionHead}><div><p>TODAY&apos;S TIMETABLE</p><h2>Upcoming meetings</h2></div><CalendarDays aria-hidden="true"/></div>
            {!known ? <p className={s.empty}>Schedule unavailable. Reconnecting automatically.</p> : upcoming.length === 0 ? <p className={s.empty}>No more reservations reported today.</p> : <div className={s.list}>{upcoming.slice(0,3).map(row => <article key={row.id} className={s.meeting}><div className={s.meetingTime}>{scheduleTime(new Date(row.start).toISOString())} – {scheduleTime(new Date(row.end).toISOString())}</div><strong>{row.title}</strong>{row.department && <span>{row.department}</span>}</article>)}{upcoming.length > 3 && <p className={s.more}>+ {upcoming.length-3} more reservations · open dashboard for full schedule</p>}</div>}
          </section>
          <section className={s.qr}><Image src="/meetspace-booking-qr.svg" alt="QR code for the MeetSpace booking page" width={144} height={144} unoptimized/><div><p>RESERVE THIS ROOM</p><h2>Scan to book</h2><span>Open MeetSpace on your phone and sign in with Google.</span><Link href="/arrange">Arrange meeting</Link></div></section>
        </aside>
      </div>
      <footer className={s.footer}><div className={s.sync}>{known ? <Wifi aria-hidden="true"/> : <WifiOff aria-hidden="true"/>}<span>{known ? `Calendar connected · Last sync ${scheduleTime(new Date(snapshot.syncedAt).toISOString())}` : "Availability not confirmed"}</span></div><span className={s.caption}>Reservation status only · Sri Lanka time · 30s sync</span><div className={s.controls}><Link href="/"><ArrowLeft size={17}/> Dashboard</Link><button type="button" onClick={toggleFullscreen}><Maximize size={17}/> Fullscreen</button></div></footer>
      {fullError && <p className={s.fullError} role="status">{fullError}</p>}
    </main>
  );
}
