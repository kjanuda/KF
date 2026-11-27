"use server";

import { signIn, signOut } from "@/auth";
import { safeBookingNext } from "@/lib/booking-navigation";

export async function loginAction(formData: FormData) {

  const redirectTo = safeBookingNext(formData.get("next"));

  await signIn("google", {
    redirectTo,
  });
}

export async function logoutAction() {
  await signOut({
    redirectTo: "/",
  });
}
