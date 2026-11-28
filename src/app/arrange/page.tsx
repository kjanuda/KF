import KFBrandImage from "next/image";
import KFBrandLink from "next/link";
import { connection } from "next/server";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import Link from "next/link";

import BookingForm from "@/components/bookings/booking-form";
import { arrangeHref, getBookingDefaults, type BookingQuery } from "@/lib/booking-navigation";

import {
  CalendarPlus,
  ArrowLeft,
  UserCircle,
} from "lucide-react";

export default async function ArrangeMeetingPage({ searchParams }: { searchParams: Promise<BookingQuery> }) {
  const defaults = getBookingDefaults(await searchParams);
  await connection();

  const session = await auth();

  if (!session?.user?.email) {
    redirect(`/login?next=${encodeURIComponent(arrangeHref(defaults))}`);
  }

  return (
    <main className="meetspace-secondary min-h-screen bg-slate-50 px-4 py-8 text-slate-900">
      {/* KF_BRAND_SECONDARY */}
      <KFBrandLink href="/" className="kf-meetspace-brand" aria-label="Kelly Felder - MeetSpace home">
        <KFBrandImage src="/kelly-felder-meetspace.png" alt="Kelly Felder" width={360} height={40} priority />
      </KFBrandLink>

      <div className="mx-auto max-w-3xl">

        <Link
          href="/"
          className="mb-6 flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"
        >
          <ArrowLeft size={18} />
          Back to Dashboard
        </Link>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">

          <div className="flex items-center gap-4">

            <div className="rounded-xl bg-blue-600 p-4 text-white">
              <CalendarPlus size={28} />
            </div>

            <div>
              <h1 className="text-2xl font-bold">
                Arrange Meeting
              </h1>

              <p className="mt-1 text-sm text-slate-500">
                Reserve your meeting room.
              </p>
            </div>

          </div>

          <div className="my-6 flex items-center gap-3 rounded-xl bg-slate-100 p-4">

            <UserCircle
              size={32}
              className="text-slate-500"
            />

            <div>
              <p className="text-sm font-semibold">
                {session.user.name}
              </p>

              <p className="text-xs text-slate-500">
                {session.user.email}
              </p>
            </div>

          </div>

          <div className="mb-5 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700" role="note">
  <strong>Public meeting schedule</strong>
  <p className="mt-1">Your meeting title, display name, department, date, time and agenda will be visible to anyone on the public website and downloadable timetable. Do not include confidential information or personal contact details.</p>
</div>
<BookingForm defaults={defaults} />

        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          MeetSpace - Meeting Room Management
        </p>

      </div>

    </main>
  );
}
