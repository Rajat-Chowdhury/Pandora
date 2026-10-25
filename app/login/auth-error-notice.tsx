"use client";

import { useEffect } from "react";
import { toast } from "sonner";

export function AuthErrorNotice() {
  useEffect(() => {
    const id = toast.error("That sign-in didn't go through. Please choose your account and try again.", {
      id: "auth-error", className: "auth-error-toast", duration: 10_000,
    });
    return () => { toast.dismiss(id); };
  }, []);
  return null;
}
