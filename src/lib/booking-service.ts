import { getGoogleCalendar } from "@/lib/google-calendar";

export function getBookingCalendarId() {
  const calendarId =
    process.env.GOOGLE_MAIN_ROOM_CALENDAR_ID;

  if (!calendarId) {
    throw new Error("Calendar not configured");
  }

  return calendarId;
}

export function isBookingAllowed(email: string) {
  return Boolean(email.trim());
}

export async function getMyBookings(email: string) {
  const calendar = getGoogleCalendar();
  const calendarId = getBookingCalendarId();

  const bookings: {
    id: string;
    title: string;
    department: string;
    start: string;
    end: string;
    canManage: boolean;
  }[] = [];

  let pageToken: string | undefined;

  do {
    const response = await calendar.events.list({
      calendarId,
      timeMin: new Date().toISOString(),
      singleEvents: true,
      showDeleted: false,
      orderBy: "startTime",
      privateExtendedProperty: [
        `organizerEmail=${email.toLowerCase()}`,
      ],
      maxResults: 100,
      pageToken,
    });

    for (const event of response.data.items ?? []) {
      const properties =
        event.extendedProperties?.private;

      if (
        properties?.source !== "MeetSpace" ||
        properties?.organizerEmail !== email.toLowerCase() ||
        !event.id ||
        !event.start?.dateTime ||
        !event.end?.dateTime ||
        event.status === "cancelled"
      ) {
        continue;
      }

      bookings.push({
        id: event.id,
        title: event.summary ?? "Untitled Meeting",
        department: properties.department ?? "",
        start: event.start.dateTime,
        end: event.end.dateTime,
        canManage: Date.parse(event.start.dateTime) > Date.now(),
      });
    }

    pageToken = response.data.nextPageToken ?? undefined;

  } while (pageToken);

  return bookings;
}


