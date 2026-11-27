"use server";

import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getGoogleCalendar } from "@/lib/google-calendar";
import { sendMeetingNotification } from "@/lib/email-service";
import { tryAcquireRoomBookingLock } from "@/lib/booking-lock";

import {
  getBookingCalendarId,
  isBookingAllowed,
} from "@/lib/booking-service";

export async function rescheduleBookingAction(
  formData: FormData
) {
  const session = await auth();
  const email = session?.user?.email?.toLowerCase();

  if (!email) {
    redirect("/login?next=/my-bookings");
  }

  if (!isBookingAllowed(email)) {
    redirect("/my-bookings?status=denied");
  }

  const eventId = String(formData.get("eventId") ?? "");
  const date = String(formData.get("date") ?? "");
  const startTime = String(formData.get("startTime") ?? "");
  const endTime = String(formData.get("endTime") ?? "");

  const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

  if (
    !eventId ||
    eventId.length > 1024 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !timePattern.test(startTime) ||
    !timePattern.test(endTime)
  ) {
    redirect("/my-bookings?status=invalid");
  }

  const calendarDate = new Date(`${date}T00:00:00Z`);

  if (
    !Number.isFinite(calendarDate.getTime()) ||
    calendarDate.toISOString().slice(0, 10) !== date
  ) {
    redirect("/my-bookings?status=invalid");
  }

  const start = new Date(`${date}T${startTime}:00+05:30`);
  const end = new Date(`${date}T${endTime}:00+05:30`);

  if (
    !Number.isFinite(start.getTime()) ||
    !Number.isFinite(end.getTime()) ||
    start <= new Date() ||
    end <= start ||
    startTime < "08:00" ||
    endTime > "18:00"
  ) {
    redirect("/my-bookings?status=invalid");
  }

  const release = tryAcquireRoomBookingLock();

  if (!release) {
    redirect("/my-bookings?status=busy");
  }

  let status = "failed";

  try {
    const calendar = getGoogleCalendar();
    const calendarId = getBookingCalendarId();

    const existing = await calendar.events.get({
      calendarId,
      eventId,
    });

    const event = existing.data;
    const properties = event.extendedProperties?.private;

    const ownsBooking =
      properties?.source === "MeetSpace" &&
      properties?.organizerEmail === email;

    const originalStart =
      Date.parse(event.start?.dateTime ?? "");

    if (!ownsBooking || event.status === "cancelled") {
      status = "denied";

    } else if (
      !Number.isFinite(originalStart) ||
      originalStart <= Date.now()
    ) {
      status = "started";

    } else {
      let conflict = false;
      let pageToken: string | undefined;

      do {
        const result = await calendar.events.list({
          calendarId,
          timeMin: start.toISOString(),
          timeMax: end.toISOString(),
          singleEvents: true,
          showDeleted: false,
          maxResults: 250,
          pageToken,
        });

        conflict = (result.data.items ?? []).some(
          (item) =>
            item.id !== eventId &&
            item.status !== "cancelled" &&
            item.transparency !== "transparent"
        );

        pageToken =
          result.data.nextPageToken ?? undefined;

      } while (pageToken && !conflict);

      if (conflict) {
        status = "conflict";
      } else {
        await calendar.events.patch(
          {
            calendarId,
            eventId,
            sendUpdates: "none",

            requestBody: {
              start: {
                dateTime: start.toISOString(),
                timeZone: "Asia/Colombo",
              },
              end: {
                dateTime: end.toISOString(),
                timeZone: "Asia/Colombo",
              },
            },
          },
          {
            headers: event.etag
              ? { "If-Match": event.etag }
              : {},
          }
        );

        status = "updated";

        await sendMeetingNotification({
          type: "rescheduled",
          email,
          title: event.summary ?? "Meeting",
          start: start.toISOString(),
          end: end.toISOString(),
        });
      }
    }

  } catch {
    console.error("Meeting operation failed");
  } finally {
    release();
  }

  revalidatePath("/my-bookings");
  revalidatePath("/");

  redirect(`/my-bookings?status=${status}`);
}


