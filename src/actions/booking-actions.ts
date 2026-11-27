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

export async function cancelBookingAction(formData: FormData) {
  const session = await auth();
  const email = session?.user?.email?.toLowerCase();

  if (!email) {
    redirect("/login?next=/my-bookings");
  }

  if (!isBookingAllowed(email)) {
    redirect("/my-bookings?status=denied");
  }

  const eventId = formData.get("eventId");

  if (
    typeof eventId !== "string" ||
    !eventId ||
    eventId.length > 1024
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

    const response = await calendar.events.get({
      calendarId,
      eventId,
    });

    const event = response.data;
    const properties =
      event.extendedProperties?.private;

    const ownsBooking =
      properties?.source === "MeetSpace" &&
      properties?.organizerEmail === email;

    const start = Date.parse(
      event.start?.dateTime ?? ""
    );

    if (!ownsBooking) {
      status = "denied";
    } else if (
      !Number.isFinite(start) ||
      start <= Date.now()
    ) {
      status = "started";
    } else {
      await calendar.events.delete({
        calendarId,
        eventId,
        sendUpdates: "none",
      });

      status = "cancelled";

      if (event.start?.dateTime && event.end?.dateTime) {
        await sendMeetingNotification({
          type: "cancelled",
          email,
          title: event.summary ?? "Meeting",
          start: event.start.dateTime,
          end: event.end.dateTime,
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


