import KFBrandImage from "next/image";
import KFBrandLink from "next/link";
import RescheduleForm from "@/components/bookings/reschedule-form";
import { connection } from "next/server";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import Link from "next/link";

import {
  ArrowLeft,
  CalendarCheck,
  CalendarPlus,
  CalendarDays,
  Clock,
  DoorOpen,
  Building2,
  Trash2,
} from "lucide-react";

import {
  getMyBookings,
  isBookingAllowed,
} from "@/lib/booking-service";

import {
  cancelBookingAction,
} from "@/actions/booking-actions";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "full",
    timeZone: "Asia/Colombo",
  }).format(new Date(value));
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Colombo",
  }).format(new Date(value));
}

export default async function MyBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await connection();

  const session = await auth();
  const email = session?.user?.email?.toLowerCase();

  if (!email) {
    redirect("/login?next=/my-bookings");
  }

  const allowed = isBookingAllowed(email);
  const params = await searchParams;

  let bookings: Awaited<
    ReturnType<typeof getMyBookings>
  > = [];

  let error = allowed
    ? ""
    : "You are not authorized to manage bookings.";

  if (allowed) {
    try {
      bookings = await getMyBookings(email);
    } catch {
      error = "Unable to load your bookings.";
    }
  }

  const messages: Record<string, string> = {
    busy: "Another booking is being processed. Please try again.",
    updated: "Meeting rescheduled successfully.",
    conflict: "Selected time slot is already reserved.",
    cancelled: "Meeting cancelled successfully.",
    denied: "You cannot cancel this booking.",
    invalid: "Invalid booking.",
    started: "This meeting has already started.",
    failed: "Unable to cancel meeting. Refresh and try again.",
  };

  const message = params.status
    ? messages[params.status]
    : "";

  return (
    <main className="meetspace-secondary min-h-screen bg-slate-50 p-4 text-slate-900 md:p-10">
      {/* KF_BRAND_SECONDARY */}
      <KFBrandLink href="/" className="kf-meetspace-brand" aria-label="Kelly Felder - MeetSpace home">
        <KFBrandImage src="/kelly-felder-meetspace.png" alt="Kelly Felder" width={360} height={40} priority />
      </KFBrandLink>

      <div className="mx-auto max-w-5xl">

        <Link
          href="/"
          className="mb-6 flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"
        >
          <ArrowLeft size={18} />
          Back to Dashboard
        </Link>

        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">

          <div className="flex items-center gap-4">

            <div className="rounded-2xl bg-blue-600 p-4 text-white">
              <CalendarCheck size={28} />
            </div>

            <div>
              <h1 className="text-3xl font-bold">
                My Bookings
              </h1>

              <p className="mt-1 text-sm text-slate-500">
                Manage your meeting reservations.
              </p>
            </div>

          </div>

          {allowed && (
            <Link
              href="/arrange"
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <CalendarPlus size={18} />
              New Booking
            </Link>
          )}

        </div>

        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4">

          <p className="font-semibold">
            {session?.user?.name ?? "Employee"}
          </p>

          <p className="text-sm text-slate-500">
            {email}
          </p>

        </div>

        {message && (
          <div
            role="status"
            className={`mb-6 rounded-xl p-4 text-sm font-medium ${
              (params.status === "cancelled" || params.status === "updated")
                ? "bg-green-100 text-green-700"
                : "bg-red-100 text-red-700"
            }`}
          >
            {message}
          </div>
        )}

        {error ? (
          <div className="rounded-xl bg-red-50 p-5 text-red-700">
            {error}
          </div>
        ) : bookings.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">

            <CalendarDays
              size={48}
              className="mx-auto mb-4 text-slate-300"
            />

            <h2 className="text-xl font-bold">
              No Upcoming Bookings
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              You have no upcoming meeting reservations.
            </p>

            <Link
              href="/arrange"
              className="mt-6 inline-block rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white"
            >
              Arrange Meeting
            </Link>

          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">

            {bookings.map((booking) => (
              <article
                key={booking.id}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >

                <div className="flex flex-wrap items-center justify-between gap-3">

                  <h2 className="text-lg font-bold">
                    {booking.title}
                  </h2>

                  <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
                    Confirmed
                  </span>

                </div>

                <div className="mt-5 space-y-3 text-sm text-slate-600">

                  <p className="flex items-center gap-3">
                    <DoorOpen size={18} />
                    Main Meeting Room
                  </p>

                  <p className="flex items-center gap-3">
                    <CalendarDays size={18} />
                    {formatDate(booking.start)}
                  </p>

                  <p className="flex items-center gap-3">
                    <Clock size={18} />
                    {formatTime(booking.start)}
                    {" - "}
                    {formatTime(booking.end)}
                  </p>

                  <p className="flex items-center gap-3">
                    <Building2 size={18} />
                    {booking.department}
                  </p>

                </div>

                <RescheduleForm booking={booking} />
{booking.canManage && (
                  <details className="mt-6 border-t border-slate-100 pt-4">

                    <summary className="cursor-pointer rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-600">
                      Cancel Meeting
                    </summary>

                    <form
                      action={cancelBookingAction}
                      className="mt-3 rounded-xl border border-red-200 p-4"
                    >

                      <input
                        type="hidden"
                        name="eventId"
                        value={booking.id}
                      />

                      <p className="mb-4 text-sm text-slate-600">
                        Cancel this reservation and release the room?
                      </p>

                      <button
                        type="submit"
                        className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-700"
                      >
                        <Trash2 size={17} />
                        Yes, Cancel Meeting
                      </button>

                    </form>

                  </details>
                )}

              </article>
            ))}

          </div>
        )}

      </div>

    </main>
  );
}



