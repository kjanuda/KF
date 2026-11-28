import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { getGoogleCalendar } from "@/lib/google-calendar";
import type { PublicMeeting } from "@/lib/public-schedule";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
function clean(value: string | null | undefined, max: number) {
  // Never publish an email address, even if accidentally typed in a public field.
  return (value ?? "").replace(/[\w.!#$%&'*+/=?^`{|}~-]+@[\w.-]+\.[A-Za-z]{2,}/g, "[email hidden]").trim().slice(0, max);
}
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const start = Date.parse(params.get("start") ?? "");
  const end = Date.parse(params.get("end") ?? "");
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || end - start > 45 * 86400000) {
    return NextResponse.json({ success: false, message: "Invalid schedule range" }, { status: 400, headers });
  }
  const calendarId = process.env.GOOGLE_MAIN_ROOM_CALENDAR_ID;
  if (!calendarId) return NextResponse.json({ success: false }, { status: 503, headers });
  try {
    const calendar = getGoogleCalendar();
    const meetings: PublicMeeting[] = [];
    let pageToken: string | undefined;
    do {
      const response = await calendar.events.list({ calendarId, timeMin: new Date(start).toISOString(), timeMax: new Date(end).toISOString(), timeZone: "Asia/Colombo", singleEvents: true, showDeleted: false, orderBy: "startTime", maxResults: 250, pageToken, fields: "nextPageToken,items(id,status,transparency,summary,description,start,end,extendedProperties(private))" });
      for (const event of response.data.items ?? []) {
        if (event.status === "cancelled" || event.transparency === "transparent") continue;
        const from = event.start?.dateTime ?? (event.start?.date ? `${event.start.date}T00:00:00+05:30` : "");
        const to = event.end?.dateTime ?? (event.end?.date ? `${event.end.date}T00:00:00+05:30` : "");
        const a = Date.parse(from), b = Date.parse(to);
        if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a || a >= end || b <= start) continue;
        const properties = event.extendedProperties?.private;
        const isMeetSpace = properties?.source === "MeetSpace";
        const lines = (event.description ?? "").split(/\r?\n/);
        const knownLayout = lines[0]?.startsWith("Department: ") && lines[1]?.startsWith("Organizer: ") && lines[2]?.startsWith("Email: ") && lines[3] === "";
        const name = isMeetSpace && knownLayout ? clean(lines[1].slice("Organizer: ".length), 150) : "";
        meetings.push({
          id: `public-${createHash("sha256").update(event.id ?? `${from}/${to}`).digest("hex").slice(0, 24)}`,
          roomId: "room-01",
          title: isMeetSpace ? clean(event.summary, 150) || "Reserved" : "Reserved",
          organizer: name && name !== "[email hidden]" ? name : "Not disclosed",
          department: isMeetSpace ? clean(properties?.department, 100) || "Not specified" : "Not disclosed",
          agenda: isMeetSpace && knownLayout ? clean(lines.slice(4).join("\n"), 2000) : "",
          start: new Date(a).toISOString(), end: new Date(b).toISOString(),
        });
      }
      pageToken = response.data.nextPageToken ?? undefined;
    } while (pageToken);
    meetings.sort((a,b) => Date.parse(a.start) - Date.parse(b.start));
    return NextResponse.json({ success: true, meetings }, { headers });
  } catch {
    console.error("Public schedule load failed");
    return NextResponse.json({ success: false, message: "Schedule unavailable" }, { status: 502, headers });
  }
}