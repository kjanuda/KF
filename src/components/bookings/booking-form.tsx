"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import type { BookingDefaults } from "@/lib/booking-navigation";

import {
  CalendarPlus,
  DoorOpen,
  MapPin,
  Clock,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
} from "lucide-react";

export default function BookingForm({ defaults }: { defaults: BookingDefaults }) {
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  const fieldClass =
    "mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (pending || success) return;

    const formData = new FormData(event.currentTarget);

    setPending(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          title: formData.get("title"),
          department: formData.get("department"),
          date: formData.get("date"),
          startTime: formData.get("startTime"),
          endTime: formData.get("endTime"),
          description: formData.get("description"),
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to book meeting."
        );
      }

      setSuccess(data.message);

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Check the schedule before retrying."
      );

    } finally {
      setPending(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6"
    >

      <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5">

        <div className="flex items-center gap-3">

          <div className="rounded-xl bg-blue-600 p-3 text-white">
            <DoorOpen size={24} />
          </div>

          <div>
            <h3 className="font-bold">
              Main Meeting Room
            </h3>

            <p className="mt-1 flex items-center gap-2 text-sm text-slate-500">
              <MapPin size={15} />
              2nd Ground Floor
            </p>
          </div>

        </div>

      </div>

      <fieldset
        disabled={pending || Boolean(success)}
        className="space-y-6 disabled:opacity-70"
      >

        <div>
          <label
            htmlFor="title"
            className="text-sm font-semibold"
          >
            Meeting Title *
          </label>

          <input
            id="title"
            name="title"
            required
            maxLength={150}
            placeholder="Enter meeting title"
            className={fieldClass}
          />
        </div>

        <div>
          <label
            htmlFor="department"
            className="text-sm font-semibold"
          >
            Department *
          </label>

          <input
            id="department"
            name="department"
            required
            maxLength={100}
            placeholder="Enter your department"
            className={fieldClass}
          />
        </div>

        <div>
          <label
            htmlFor="date"
            className="text-sm font-semibold"
          >
            Meeting Date *
          </label>

          <input
            id="date"
            name="date"
              defaultValue={defaults.date}
            type="date"
            required
            className={fieldClass}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">

          <div>
            <label
              htmlFor="startTime"
              className="text-sm font-semibold"
            >
              Start Time *
            </label>

            <input
              id="startTime"
              name="startTime"
              defaultValue={defaults.startTime}
              type="time"
              min="08:00"
              max="18:00"
              required
              className={fieldClass}
            />
          </div>

          <div>
            <label
              htmlFor="endTime"
              className="text-sm font-semibold"
            >
              End Time *
            </label>

            <input
              id="endTime"
              name="endTime"
              defaultValue={defaults.endTime}
              type="time"
              min="08:00"
              max="18:00"
              required
              className={fieldClass}
            />
          </div>

        </div>

        <div className="flex items-center gap-2 rounded-xl bg-slate-100 p-3 text-xs text-slate-600">
          <Clock size={16} />
          Sri Lanka Time (GMT+05:30) | 8 AM - 6 PM
        </div>

        <div>
          <label
            htmlFor="description"
            className="text-sm font-semibold"
          >
            Meeting Agenda
          </label>

          <textarea
            id="description"
            name="description"
            rows={4}
            maxLength={2000}
            placeholder="Enter meeting agenda or additional details"
            className={fieldClass}
          />
        </div>

      </fieldset>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle size={22} />
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="rounded-xl border border-green-200 bg-green-50 p-5 text-green-700"
        >

          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 size={24} />
            {success}
          </div>

          <p className="mt-2 text-sm">
            Your reservation has been saved to Google Calendar.
          </p>

          <Link
            href="/#schedule"
            className="mt-4 inline-block text-sm font-semibold underline"
          >
            View Meeting Schedule
          </Link>

        </div>
      )}

      {!success && (
        <button
          type="submit"
          disabled={pending}
          className="flex w-full items-center justify-center gap-3 rounded-xl bg-blue-600 px-6 py-4 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? (
            <>
              <LoaderCircle
                size={20}
                className="animate-spin"
              />
              Checking availability...
            </>
          ) : (
            <>
              <CalendarPlus size={20} />
              Confirm Meeting Booking
            </>
          )}
        </button>
      )}

    </form>
  );
}
