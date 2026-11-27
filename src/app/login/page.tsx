import KFBrandImage from "next/image";
import KFBrandLink from "next/link";
import { connection } from "next/server";
import { auth } from "@/auth";
import { safeBookingNext } from "@/lib/booking-navigation";
import { redirect } from "next/navigation";
import Link from "next/link";
import { loginAction } from "@/actions/auth-actions";
import { CalendarDays, ArrowLeft } from "lucide-react";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const next = safeBookingNext(params.next);

  await connection();
  const session = await auth();

  if (session?.user) {
    redirect(next);
  }

  return (
    <main className="meetspace-secondary flex min-h-screen items-center justify-center bg-slate-100 p-6 text-slate-900">
      {/* KF_BRAND_SECONDARY */}
      <KFBrandLink href="/" className="kf-meetspace-brand" aria-label="Kelly Felder - MeetSpace home">
        <KFBrandImage src="/kelly-felder-meetspace.png" alt="Kelly Felder" width={360} height={40} priority />
      </KFBrandLink>

      <div className="w-full max-w-md">

        <Link
          href="/"
          className="mb-6 flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"
        >
          <ArrowLeft size={18} />
          Back to Dashboard
        </Link>

        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-lg">

          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-white">
            <CalendarDays size={32} />
          </div>

          <h1 className="text-3xl font-bold">
            MeetSpace
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Meeting Room Management
          </p>

          <hr className="my-8 border-slate-200" />

          <h2 className="text-xl font-semibold">
            {next.startsWith("/arrange")
              ? "Sign in to arrange a meeting"
              : "Welcome back"}
          </h2>

          <p className="mt-3 text-sm text-slate-500">
            Continue with your Google account.
          </p>

          <form action={loginAction} className="mt-8">

            <input type="hidden" name="next" value={next} />

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 px-5 py-4 text-sm font-semibold hover:bg-slate-50"
            >
              <svg width="22" height="22" viewBox="0 0 48 48">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.24 5.48-4.76 7.18l7.73 6C44.42 38.04 46.98 31.92 46.98 24.55z"/>
                <path fill="#FBBC05" d="M10.53 28.59A14.41 14.41 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.92 23.92 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78z"/>
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
              </svg>

              Continue with Google
            </button>

          </form>

          <p className="mt-8 text-xs text-slate-400">
            MeetSpace - Workspace Management
          </p>

        </div>
      </div>
    </main>
  );
}


