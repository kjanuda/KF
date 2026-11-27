"use client";

import dynamic from "next/dynamic";

const MeetingDashboard = dynamic(
  () => import("../dashboard/meeting-dashboard"),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="text-sm text-slate-500">
          Loading workspace...
        </p>
      </div>
    ),
  }
);

interface DashboardProps {
  userName: string;
  userEmail: string;
  isLoggedIn: boolean;
}

export default function DashboardClient(
  props: DashboardProps
) {
  return <MeetingDashboard {...props} />;
}