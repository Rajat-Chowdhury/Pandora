import { redirect } from "next/navigation";

export const metadata = { title: "New password · Pandora" };

export default function NewPasswordPage() {
  redirect("/login");
}
