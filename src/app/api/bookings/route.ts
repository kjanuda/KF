import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { getGoogleCalendar } from "@/lib/google-calendar";
import { sendMeetingNotification } from "@/lib/email-service";
import { tryAcquireRoomBookingLock } from "@/lib/booking-lock";

export const runtime = "nodejs";



export async function POST(request: NextRequest) {
  const session = await auth();

  const email = session?.user?.email?.toLowerCase();

  if (!email) {
    return NextResponse.json(
      { success: false, message: "Please sign in first." },
      { status: 401 }
    );
  }

  

  

  let body: Record<string, unknown>;

  try {
    const data: unknown = await request.json();

    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new Error("Invalid body");
    }

    body = data as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { success: false, message: "Invalid request." },
      { status: 400 }
    );
  }

  const title = typeof body.title === "string"
    ? body.title.trim() : "";

  const department = typeof body.department === "string"
    ? body.department.trim() : "";

  const description = typeof body.description === "string"
    ? body.description.trim() : "";

  const date = typeof body.date === "string"
    ? body.date : "";

  const startTime = typeof body.startTime === "string"
    ? body.startTime : "";

  const endTime = typeof body.endTime === "string"
    ? body.endTime : "";

  if (
    !title ||
    !department ||
    title.length > 150 ||
    department.length > 100 ||
    description.length > 2000 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(startTime) ||
    !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(endTime)
  ) {
    return NextResponse.json(
      { success: false, message: "Enter valid meeting details." },
      { status: 400 }
    );
  }

  const calendarDate = new Date(`${date}T00:00:00Z`);

  if (
    !Number.isFinite(calendarDate.getTime()) ||
    calendarDate.toISOString().slice(0, 10) !== date
  ) {
    return NextResponse.json(
      { success: false, message: "Invalid meeting date." },
      { status: 400 }
    );
  }

  const start = new Date(
    `${date}T${startTime}:00+05:30`
  );

  const end = new Date(
    `${date}T${endTime}:00+05:30`
  );

  if (
    startTime < "08:00" ||
    endTime > "18:00" ||
    end <= start ||
    start <= new Date()
  ) {
    return NextResponse.json(
      {
        success: false,
        message: "Choose a future time between 8 AM and 6 PM, with a valid end time.",
      },
      { status: 400 }
    );
  }

  const calendarId =
    process.env.GOOGLE_MAIN_ROOM_CALENDAR_ID;

  if (!calendarId) {
    return NextResponse.json(
      {
        success: false,
        message: "Meeting room is not configured.",
      },
      { status: 503 }
    );
  }

  const release = tryAcquireRoomBookingLock();

  if (!release) {
    return NextResponse.json(
      {
        success: false,
        message: "Another booking is being processed. Please try again.",
      },
      { status: 409 }
    );
  }

  

  try {
    const calendar = getGoogleCalendar();

    const availability =
      await calendar.freebusy.query({
        requestBody: {
          timeMin: start.toISOString(),
          timeMax: end.toISOString(),
          timeZone: "Asia/Colombo",
          items: [{ id: calendarId }],
        },
      });

    const room =
      availability.data.calendars?.[calendarId];

    if (!room || room.errors?.length) {
      return NextResponse.json(
        {
          success: false,
          message: "Unable to verify room availability.",
        },
        { status: 503 }
      );
    }

    if ((room.busy ?? []).length > 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Meeting room is already reserved for this time.",
        },
        { status: 409 }
      );
    }

    const event = await calendar.events.insert({
      calendarId,
      sendUpdates: "none",

      requestBody: {
        summary: title,

        location: "Main Meeting Room - 2nd Ground Floor",

        description: [
          `Department: ${department}`,
          `Organizer: ${session?.user?.name ?? email}`,
          `Email: ${email}`,
          "",
          description,
        ].join("\n"),

        start: {
          dateTime: start.toISOString(),
          timeZone: "Asia/Colombo",
        },

        end: {
          dateTime: end.toISOString(),
          timeZone: "Asia/Colombo",
        },

        transparency: "opaque",
        visibility: "private",

        extendedProperties: {
          private: {
            source: "MeetSpace",
            organizerEmail: email,
            department,
          },
        },
      },
    });

    const emailSent = await sendMeetingNotification({
      type: "confirmed",
      email,
      title,
      start: start.toISOString(),
      end: end.toISOString(),
    });

    return NextResponse.json(
      {
        success: true,
        emailSent,
        message: "Meeting booked successfully!",
        bookingId: event.data.id,
      },
      { status: 201 }
    );

  } catch {
    console.error("Google Calendar booking failed");

    return NextResponse.json(
      {
        success: false,
        message: "Booking could not be confirmed. Check the schedule before retrying.",
      },
      { status: 502 }
    );

  } finally {
    release();
  }
}



