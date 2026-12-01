"use client";
import KFBrandImage from "next/image";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { arrangeHref } from "@/lib/booking-navigation";
import { ArrowUpRight, CalendarDays, CalendarPlus, CalendarCheck, ChevronLeft, ChevronRight, Clock3, DoorOpen, LayoutGrid, LogIn, LogOut, MapPin, Users, RefreshCw } from "lucide-react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import { format, addDays } from "date-fns";
import { rooms } from "@/lib/mock-data";
import { useLiveCalendar } from "@/hooks/use-live-calendar";
import { logoutAction } from "@/actions/auth-actions";
import type { Meeting } from "@/types/meeting";
import s from "./meeting-dashboard.module.css";
import { PublicMeetingDialog, DailyScheduleDownload } from "./public-schedule-tools";
import { usePublicSchedule, calendarReservations } from "@/hooks/use-public-schedule";
import type { ScheduleRange } from "@/lib/public-schedule";

const zone = "Asia/Colombo";
const time = (value: string | Date) => new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: zone }).format((typeof value === "string" ? new Date(value) : value));
const longDate = (value: string | Date) => new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "long", timeZone: zone }).format((typeof value === "string" ? new Date(value) : value));
const dayKey = (value: Date) => new Date(value.getTime() + 330 * 60000).toISOString().slice(0,10);
const hasMyBookings = true;
const nav = [
  { href: "#overview", label: "Overview", icon: LayoutGrid },
  { href: "#schedule", label: "Schedule", icon: CalendarDays },
  { href: "/arrange", label: "Arrange", icon: CalendarPlus },
  { href: "/my-bookings", label: "My bookings", icon: CalendarCheck },
];

export default function MeetingDashboard({ userName, userEmail, isLoggedIn }: { userName: string; userEmail: string; isLoggedIn: boolean }) {
  const [now, setNow] = useState(() => new Date());
  const [selected, setSelected] = useState<Meeting | null>(null);
  // MEETSPACE_PUBLIC_DETAILS_V1
  const [publicRange, setPublicRange] = useState<ScheduleRange | null>(null);
  const [reportDay, setReportDay] = useState("");
  const publicMeetings = usePublicSchedule(publicRange);
  const [activeNav, setActiveNav] = useState("#overview");
  const [dateOffset, setDateOffset] = useState(0);
  const [upcoming, setUpcoming] = useState<Meeting[]>([]);
  const [upcomingResult, setUpcomingState] = useState<{
    day: string;
    status: "ready" | "error";
  } | null>(null);
  const calendarRef = useRef<FullCalendar | null>(null);
  const room = rooms.find((item) => item.id === "room-01");
  // Existing availability hook and FullCalendar use the browser's local calendar dates.
  const today = format(now, "yyyy-MM-dd");
  const live = useLiveCalendar(today);
  const { meetings, todayMeetings, roomStatus, loading, error, setRange } = live;
  const todayKnown = !loading && !error && roomStatus["room-01"] === "connected";
  const todaySlots = todayMeetings.filter((item) => item.roomId === "room-01").sort((a,b) => Date.parse(a.start) - Date.parse(b.start));
  const occupied = todayKnown && todaySlots.some((item) => Date.parse(item.start) <= now.getTime() && Date.parse(item.end) > now.getTime());
  const status = loading ? "Checking" : !todayKnown ? "Unavailable" : occupied ? "Occupied" : "Available";
  const next = todayKnown ? todaySlots.find((item) => Date.parse(item.start) > now.getTime()) : undefined;
  const colomboToday = dayKey(now);

  // MEETSPACE_LIVE_COUNTDOWN

  const nowMs = now.getTime();

  let busyUntil = 0;

  if (todayKnown && occupied) {
    for (const slot of todaySlots) {
      const start = Date.parse(slot.start);
      const end = Date.parse(slot.end);

      if (
        end > nowMs &&
        start <= Math.max(nowMs, busyUntil)
      ) {
        busyUntil = Math.max(busyUntil, end);
      }
    }
  }

  function formatCountdown(target: number) {
    const total = Math.max(
      0,
      Math.ceil((target - nowMs) / 1000)
    );

    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;

    return [
      `${String(hours).padStart(2, "0")}h`,
      `${String(minutes).padStart(2, "0")}m`,
      `${String(seconds).padStart(2, "0")}s`,
    ].join(" ");
  }

  const dayEnd = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1
  ).getTime();

  let statusDetail = "Please check again";
  let statusCountdown = "";
  let countdownLabel = "";

  if (loading) {
    statusDetail = "Checking live availability...";

  } else if (!todayKnown) {
    statusDetail = "Availability could not be confirmed";

  } else if (occupied && busyUntil > nowMs) {

    if (busyUntil >= dayEnd) {
      statusDetail = "Reserved through the end of today";
    } else {
      statusDetail =
        `Expected free at ${time(new Date(busyUntil))}`;
    }

    statusCountdown = formatCountdown(busyUntil);

    countdownLabel =
      busyUntil >= dayEnd
        ? "Time until end of today's schedule"
        : "Remaining reservation time";

  } else if (occupied) {
    statusDetail = "Reservation in progress";

  } else if (next) {

    statusDetail =
      `Next reservation at ${time(next.start)}`;

    statusCountdown =
      formatCountdown(Date.parse(next.start));

    countdownLabel = "Time until next reservation";

  } else {
    statusDetail = "No more busy slots reported today";
  }

  const upcomingState =
    upcomingResult?.day === colomboToday
      ? upcomingResult.status
      : "loading";

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let pending = false;
    const start = new Date(`${colomboToday}T00:00:00+05:30`);
    const end = new Date(start.getTime() + 14 * 86400000);
    async function load() {
      if (pending) return;
      pending = true;
      try {
        const params = new URLSearchParams({ start: start.toISOString(), end: end.toISOString() });
        const res = await fetch(`/api/availability?${params}`, { cache: "no-store", signal: controller.signal });
        const data = await res.json();
        if (!res.ok || !data.success || data.roomStatus?.["room-01"] !== "connected" || !Array.isArray(data.meetings)) throw new Error("Unavailable");
        if (active) {
          setUpcoming(data.meetings.filter((item: Meeting) => item.roomId === "room-01"));
          setUpcomingState({ day: colomboToday, status: "ready" });
        }
      } catch {
        if (active) { setUpcoming([]); setUpcomingState({ day: colomboToday, status: "error" }); }
      } finally { pending = false; }
    }
    
    void load();
    const timer = setInterval(load, 30000);
    return () => { active = false; controller.abort(); clearInterval(timer); };
  }, [colomboToday]);

  const future = upcoming.filter((item) => Date.parse(item.start) > now.getTime()).sort((a,b) => Date.parse(a.start)-Date.parse(b.start));
  const visibleStatus = "visibleRoomStatus" in live ? (live.visibleRoomStatus as Record<string, string> | undefined)?.["room-01"] : undefined;
  const visibleKnown = !loading && !error && (visibleStatus === undefined ? todayKnown : visibleStatus === "connected");
  const days = Array.from({ length: 7 }, (_, i) => addDays(new Date(`${today}T12:00:00`), dateOffset + i));
  const calendarRows = loading || error || !visibleKnown ? [] : calendarReservations(
    meetings.filter((item) => item.roomId === "room-01"), publicMeetings
  );
  const events = calendarRows.map((item) => ({ id: item.id, title: "Reserved", start: item.start, end: item.end, backgroundColor: "#414145", borderColor: "#414145" }));

  function jumpTo(date: string) {
    setReportDay(date);
    calendarRef.current?.getApi().gotoDate(date);
    setActiveNav("#schedule");
    document.getElementById("schedule")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div className={s.canvas}>
      <div className={s.shell}>
        <aside className={s.rail} aria-label="Workspace navigation">
          <Link href="/" className={s.brand} aria-label="Kelly Felder - MeetSpace home">
            {/* KF_BRAND_DASHBOARD */}
            <KFBrandImage src="/kelly-felder-meetspace.png" alt="Kelly Felder" width={360} height={40} priority className={s.brandLogo} />
            <span>MEETSPACE</span>
          </Link>
          <nav className={s.nav}>
            {nav.filter((item) => hasMyBookings || item.href !== "/my-bookings").map(({ href, label, icon: Icon }) => <Link key={href} href={href} onClick={() => setActiveNav(href)} className={s.navItem} data-active={activeNav === href} aria-current={activeNav === href ? "location" : undefined}><Icon size={21}/><span>{label}</span></Link>)}
          </nav>
          <div className={s.railBottom}>
            <span className={s.avatar} title={isLoggedIn ? userName || userEmail : "Guest"}>{isLoggedIn ? (userName || userEmail || "U").slice(0,1).toUpperCase() : "G"}</span>
            {isLoggedIn ? <form action={logoutAction}><button className={s.navItem} type="submit"><LogOut size={20}/><span>Logout</span></button></form> : <Link href="/login" className={s.navItem}><LogIn size={20}/><span>Sign in</span></Link>}
          </div>
        </aside>

        <main className={s.main} id="overview">
          <header className={s.header}>
            <div><p className={s.eyebrow}>KELLY FELDER / MEETING ROOM</p><h1>Today’s Schedule<span>.</span></h1><p className={s.muted}>{longDate(now)} · {time(now)} · Sri Lanka</p></div>
            <Link href="/arrange" className={s.primary}><CalendarPlus size={18}/> <span>Arrange meeting</span></Link>
          </header>

          <section className={s.featureGrid} aria-label="Meeting room overview">
            <article className={s.feature} data-tone="blue">
              <div className={s.cardTop}><DoorOpen size={23}/><span className={s.pill}>01 ROOM</span></div>
              <h2>Main Meeting Room</h2><p><MapPin size={14}/> 2nd Ground Floor</p>
              {room && <p><Users size={14}/> {room.capacity} people</p>}
              <div className={s.cardFoot}>Your shared meeting space</div>
            </article>
            <article className={s.feature} data-tone={occupied ? "peach" : todayKnown ? "mint" : "yellow"}>
              <div className={s.cardTop}><span className={s.statusDot} data-status={status}/><span className={s.pill}>LIVE STATUS</span></div>
              <h2>{status}</h2><p>{loading ? "Synchronizing calendar" : !todayKnown ? "Availability is not confirmed" : occupied ? "A reservation is in progress" : "No current reservation"}</p>
              <div className={s.cardFoot}>
  <span>{statusDetail}</span>

  {statusCountdown && (
    <div style={{ marginTop: 12 }}>
      <div
        style={{
          fontSize: "clamp(20px, 2vw, 28px)",
          fontWeight: 750,
          fontVariantNumeric: "tabular-nums",
          letterSpacing: "-0.03em",
          lineHeight: 1.2,
        }}
      >
        {statusCountdown}
      </div>

      <div
        style={{
          fontSize: 11,
          fontWeight: 500,
          opacity: 0.8,
          marginTop: 5,
        }}
      >
        {countdownLabel}
      </div>
    </div>
  )}
</div>
            </article>
            <article className={s.feature} data-tone="yellow">
              <div className={s.cardTop}><Clock3 size={23}/><span className={s.pill}>TODAY</span></div>
              <h2>{todayKnown ? String(todaySlots.length).padStart(2,"0") : "—"}</h2><p>Reported busy time blocks</p>
              <div className={s.cardFoot}>08:00 AM – 06:00 PM booking hours</div>
            </article>
            <article className={s.feature} data-tone="peach">
              <div className={s.cardTop}><CalendarCheck size={23}/><span className={s.pill}>MY WORKSPACE</span></div>
              <h2>{hasMyBookings ? (isLoggedIn ? "My bookings" : "Your bookings") : "New meeting"}</h2><p>{hasMyBookings ? (isLoggedIn ? "Manage your reservations" : "Sign in to manage meetings") : "Reserve the shared meeting room"}</p>
              <Link href={hasMyBookings ? "/my-bookings" : "/arrange"} className={s.cardLink}>{hasMyBookings ? "Open bookings" : "Arrange meeting"} <ArrowUpRight size={16}/></Link>
            </article>
          </section>

          <section className={s.section} aria-labelledby="today-heading">
            <div className={s.sectionHead}><div><p className={s.eyebrow}>DAILY AGENDA</p><h2 id="today-heading">Today’s reservations</h2></div><span className={s.smallTag}>{todayKnown ? `${todaySlots.length} busy slots` : "Status unknown"}</span></div>
            {!todayKnown ? <div className={s.empty}>{loading ? "Loading today’s reservations…" : "Today’s schedule is unavailable. Please check again."}</div> : todaySlots.length === 0 ? <div className={s.empty}><CalendarDays size={24}/><div><strong>No busy slots reported today</strong><p>Choose a time to arrange your next meeting.</p></div><Link href="/arrange" className={s.textLink}>New meeting <ArrowUpRight size={15}/></Link></div> : <div className={s.agendaGrid}>{todaySlots.map((item, i) => <button type="button" className={s.agenda} data-tone={i % 2 === 0 ? "lavender" : "mint"} key={item.id} onClick={() => setSelected(item)}><span>{time(item.start)} – {time(item.end)}</span><strong>Reserved</strong><small>Main Meeting Room</small></button>)}</div>}
          </section>

          <section className={s.section} id="schedule" aria-labelledby="schedule-heading">
            <div className={s.sectionHead}><div><p className={s.eyebrow}>ROOM CALENDAR</p><h2 id="schedule-heading">Meeting schedule</h2></div><span className={s.sync}><RefreshCw size={14}/> 30s sync</span></div>
            <DailyScheduleDownload key={reportDay || colomboToday} suggestedDay={reportDay || colomboToday} />
            <div className={s.calendarCard}>
              <div className={s.calendarNote}>{loading ? "Loading live schedule…" : error ? "Calendar connection failed." : !visibleKnown ? "Calendar availability is unknown. Empty slots may not be free." : "Click a reserved meeting to view its details. Availability is checked again when booking."}<br/>Click an empty time slot to arrange a meeting. Calendar grid uses your device time zone; booking times are Sri Lanka time.</div>
              <div className={s.calendarScroll}><div className={s.calendarInner}>
                <FullCalendar
                  dateClick={(info) => {
                    const date = info.allDay ? info.dateStr : dayKey(info.date);
                    if (date < dayKey(new Date())) {
                      window.alert("Please select today or a future date.");
                      return;
                    }
                    if (info.allDay) {
                      window.location.assign(arrangeHref({ date }));
                      return;
                    }
                    const start = info.date;
                    const end = new Date(start.getTime() + 30 * 60000);
                    const local = (value: Date) => new Date(value.getTime() + 330 * 60000).toISOString();
                    const startTime = local(start).slice(11, 16);
                    const endTime = local(end).slice(11, 16);
                    if (start.getTime() <= Date.now() || startTime < "08:00" || endTime > "18:00" || dayKey(end) !== date) {
                      window.alert("Choose a future time between 8 AM and 6 PM Sri Lanka time.");
                      return;
                    }
                    window.location.assign(arrangeHref({ date, startTime, endTime }));
                  }}
                  ref={calendarRef} plugins={[dayGridPlugin,timeGridPlugin,interactionPlugin]} initialView="timeGridWeek" firstDay={1} timeZone="local" headerToolbar={{left:"prev,next today",center:"title",right:"dayGridMonth,timeGridWeek,timeGridDay"}} buttonText={{today:"Today",month:"Month",week:"Week",day:"Day"}} events={events} datesSet={(info) => { setSelected(null); const range = { start: info.start.toISOString(), end: info.end.toISOString() }; setRange((old) => old?.start === range.start && old?.end === range.end ? old : range); setPublicRange((old) => old?.start === range.start && old?.end === range.end ? old : range); setReportDay(format(info.view.calendar.getDate(), "yyyy-MM-dd")); }} slotMinTime="08:00:00" slotMaxTime="18:00:00" slotDuration="00:30:00" allDaySlot={false} nowIndicator={true} editable={false} height="auto" eventClick={(info) => setSelected(calendarRows.find((item) => item.id === info.event.id) ?? null)}/>
              </div></div>
              {selected && <PublicMeetingDialog key={`${selected.id}/${selected.start}/${selected.end}`} selection={selected} onClose={() => setSelected(null)} />}
            </div>
          </section>
          <footer className={s.footer}>MeetSpace · Shared room scheduling</footer>
        </main>

        <aside className={s.right} aria-label="Calendar and upcoming reservations">
          <div className={s.profile}><span className={s.avatar}>{isLoggedIn ? (userName || userEmail || "U").slice(0,1).toUpperCase() : "G"}</span><div><strong>{isLoggedIn ? userName || "Employee" : "Guest viewer"}</strong><p>{isLoggedIn ? "Signed in" : "Public schedule"}</p></div></div>
          <section className={s.sideSection}>
            <div className={s.monthHead}><h2>{format(days[0], "MMMM yyyy")}</h2><div><button type="button" aria-label="Previous seven days" onClick={() => setDateOffset((x) => x-7)}><ChevronLeft size={17}/></button><button type="button" aria-label="Next seven days" onClick={() => setDateOffset((x) => x+7)}><ChevronRight size={17}/></button></div></div>
            <div className={s.days}>{days.map((d) => { const key = format(d,"yyyy-MM-dd"); return <button type="button" key={key} data-current={key===today} onClick={() => jumpTo(key)} aria-label={format(d,"EEEE, d MMMM yyyy")}><small>{format(d,"EEEEE")}</small><strong>{format(d,"dd")}</strong></button>; })}</div>
            <p className={s.hint}>Select a day to open its schedule.</p>
          </section>
          <section className={s.sideSection}>
            <div className={s.sectionHead}><h2>Upcoming</h2><span className={s.smallTag}>14 days</span></div>
            {upcomingState !== "ready" ? <p className={s.hint}>{upcomingState === "loading" ? "Loading reservations…" : "Unable to load reservations."}</p> : future.length === 0 ? <div className={s.sideEmpty}><CalendarDays size={22}/><p>No upcoming busy slots reported.</p></div> : <div className={s.upcoming}>{future.slice(0,5).map((item,i) => <button type="button" className={s.upcomingItem} key={item.id} onClick={() => jumpTo(dayKey(new Date(item.start)))}><span className={s.upcomingIcon} data-tone={i%2 ? "mint" : "lavender"}><CalendarDays size={18}/></span><span><strong>Reserved</strong><small>{longDate(item.start)}</small><small>{time(item.start)} – {time(item.end)}</small></span><ChevronRight size={15}/></button>)}</div>}
          </section>
          <section className={s.sideSection}><h2>Quick actions</h2><Link href="/display" className={s.quick}><CalendarDays size={18}/><span>Room display</span><ArrowUpRight size={15}/></Link><Link href="/arrange" className={s.quick}><CalendarPlus size={18}/><span>Arrange meeting</span><ArrowUpRight size={15}/></Link>{hasMyBookings && <Link href="/my-bookings" className={s.quick}><CalendarCheck size={18}/><span>My bookings</span><ArrowUpRight size={15}/></Link>}</section>
          <div className={s.sideNote}><span className={s.statusDot} data-status={todayKnown ? "Available" : "Unavailable"}/><div><strong>{todayKnown ? "Calendar connected" : "Calendar status unknown"}</strong><p>Meeting details and daily timetables are public; account email addresses stay hidden.</p></div></div>
        </aside>
      </div>
    </div>
  );
}


