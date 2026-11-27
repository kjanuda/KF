import { NextRequest, NextResponse } from "next/server";
import { getGoogleCalendar } from "@/lib/google-calendar";

export async function GET(request: NextRequest) {
  try {
    const start = request.nextUrl.searchParams.get("start");
    const end = request.nextUrl.searchParams.get("end");

    if (!start || !end) {
      return NextResponse.json(
        { success: false, message: "Start and end required" },
        { status: 400 }
      );
    }

    const timeMin = new Date(start);
    const timeMax = new Date(end);

    const duration =
      timeMax.getTime() - timeMin.getTime();

    if (
      !Number.isFinite(duration) ||
      duration <= 0 ||
      duration > 45 * 24 * 60 * 60 * 1000
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid date range" },
        { status: 400 }
      );
    }

    const rooms = [
      {
        id: "room-01",
        calendarId: process.env.GOOGLE_MAIN_ROOM_CALENDAR_ID,
      },
    ];

    const configuredRooms = rooms.filter(
      (room) => Boolean(room.calendarId)
    );

    if (!configuredRooms.length) {
      throw new Error("No configured room calendars");
    }

    const calendar = getGoogleCalendar();

    const response = await calendar.freebusy.query({
      requestBody: {
        timeMin: timeMin.toISOString(),
        timeMax: timeMax.toISOString(),
        timeZone: "Asia/Colombo",
        items: configuredRooms.map((room) => ({
          id: room.calendarId,
        })),
      },
    });

    const roomStatus: Record<string, string> = {};

    const meetings: {
      id: string;
      roomId: string;
      title: string;
      department: string;
      organizer: string;
      start: string;
      end: string;
    }[] = [];

    for (const room of rooms) {
      if (!room.calendarId) {
        roomStatus[room.id] = "not-connected";
        continue;
      }

      const result =
        response.data.calendars?.[room.calendarId];

      if (!result || result.errors?.length) {
        roomStatus[room.id] = "unavailable";
        continue;
      }

      roomStatus[room.id] = "connected";

      for (const slot of result.busy ?? []) {
        if (!slot.start || !slot.end) continue;

        meetings.push({
          id: `${room.id}-${slot.start}`,
          roomId: room.id,
          title: "Reserved",
          department: "Private",
          organizer: "Private",
          start: slot.start,
          end: slot.end,
        });
      }
    }

    return NextResponse.json(
      {
        success: true,
        meetings,
        roomStatus,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );

  } catch {
    console.error("Availability API failed");

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load room availability",
      },
      { status: 500 }
    );
  }
}

