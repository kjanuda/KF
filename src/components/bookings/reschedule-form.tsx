import { CalendarClock } from "lucide-react";
import { rescheduleBookingAction } from "@/actions/reschedule-actions";

interface Props {
  booking: {
    id: string;
    title: string;
    start: string;
    end: string;
    canManage: boolean;
  };
}

function localDateTime(value: string) {
  return new Date(
    Date.parse(value) + 330 * 60 * 1000
  ).toISOString();
}

export default function RescheduleForm({
  booking,
}: Props) {
  if (!booking.canManage) {
    return null;
  }

  const start = localDateTime(booking.start);
  const end = localDateTime(booking.end);

  const fieldClass =
    "mt-2 w-full rounded-xl border border-violet-200 bg-white px-4 py-3 text-sm outline-none focus:border-violet-500";

  return (
    <details className="mt-5 rounded-2xl bg-violet-50 p-4">

      <summary className="cursor-pointer text-sm font-semibold text-violet-700">
        Edit / Reschedule Meeting
      </summary>

      <form
        action={rescheduleBookingAction}
        className="mt-5 space-y-4"
      >
        <input
          type="hidden"
          name="eventId"
          value={booking.id}
        />

        <div>
          <p className="text-xs text-slate-500">
            Meeting Title
          </p>
          <p className="mt-1 font-semibold">
            {booking.title}
          </p>
        </div>

        <label className="block text-sm font-medium">
          Meeting Date

          <input
            name="date"
            type="date"
            defaultValue={start.slice(0, 10)}
            required
            className={fieldClass}
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">

          <label className="text-sm font-medium">
            Start Time

            <input
              name="startTime"
              type="time"
              min="08:00"
              max="18:00"
              defaultValue={start.slice(11, 16)}
              required
              className={fieldClass}
            />
          </label>

          <label className="text-sm font-medium">
            End Time

            <input
              name="endTime"
              type="time"
              min="08:00"
              max="18:00"
              defaultValue={end.slice(11, 16)}
              required
              className={fieldClass}
            />
          </label>

        </div>

        <p className="text-xs text-slate-500">
          Sri Lanka Time - GMT+05:30
        </p>

        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-700"
        >
          <CalendarClock size={18} />
          Save Changes
        </button>

      </form>

    </details>
  );
}

