"use client";

import { useEffect, useState } from "react";
import type { Meeting } from "@/types/meeting";

type CalendarRange = {
  start: string;
  end: string;
};

type Availability = {
  success: boolean;
  meetings: Meeting[];
  roomStatus: Record<string, string>;
};

export function useLiveCalendar(today: string) {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [todayMeetings, setTodayMeetings] = useState<Meeting[]>([]);
  const [roomStatus, setRoomStatus] =
    useState<Record<string, string>>({});

  const [visibleRoomStatus, setVisibleRoomStatus] = useState<Record<string, string>>({});

  const [range, setRange] =
    useState<CalendarRange | null>(null);

  const [loadedKey, setLoadedKey] =
    useState<string | null>(null);

  const requestKey = JSON.stringify([
    today,
    range?.start ?? null,
    range?.end ?? null,
  ]);

  const loading = loadedKey !== requestKey;
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let pending = false;

    const controller = new AbortController();

    const dayStart = new Date(`${today}T00:00:00`);
    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);

    const todayRange = {
      start: dayStart.toISOString(),
      end: dayEnd.toISOString(),
    };

    const visibleRange = range ?? todayRange;

    async function fetchRange(
      value: CalendarRange
    ): Promise<Availability> {
      const params = new URLSearchParams(value);

      const response = await fetch(
        `/api/availability?${params}`,
        {
          cache: "no-store",
          signal: controller.signal,
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error("Calendar synchronization failed");
      }

      return data;
    }

    async function refresh() {
      if (pending) return;
      pending = true;

      try {
        const [visible, current] = await Promise.all([
          fetchRange(visibleRange),
          fetchRange(todayRange),
        ]);

        if (!active) return;

        setMeetings(visible.meetings);
        setTodayMeetings(current.meetings);
        setRoomStatus(current.roomStatus);
        setVisibleRoomStatus(visible.roomStatus);
        setError("");

      } catch {
        if (!active) return;

        setMeetings([]);
        setTodayMeetings([]);
        setRoomStatus({});
        setVisibleRoomStatus({});
        setError("Calendar synchronization failed");

      } finally {
        pending = false;

        if (active) setLoadedKey(requestKey);
      }
    }

    
    refresh();

    const timer = setInterval(refresh, 30000);

    return () => {
      active = false;
      controller.abort();
      clearInterval(timer);
    };
  }, [range, today, requestKey]);

  return {
    meetings,
    todayMeetings,
    roomStatus,
    visibleRoomStatus,
    loading,
    error,
    setRange,
  };
}


