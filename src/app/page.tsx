import { connection } from "next/server";
import { auth } from "@/auth";
import DashboardClient from "@/components/dashboard/dashboard-client";

export default async function Home() {
  await connection();
  const session = await auth();

  return (
    <DashboardClient
      userName={session?.user?.name ?? ""}
      userEmail={session?.user?.email ?? ""}
      isLoggedIn={Boolean(session?.user)}
    />
  );
}

