import { redirect } from "next/navigation";

export const metadata = { title: "Reset password · Pandora" };

export default function ResetPage() {
  redirect("/login");
}
