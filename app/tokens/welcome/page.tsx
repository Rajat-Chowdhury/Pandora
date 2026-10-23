import { Onboarding } from "@/app/app/welcome/onboarding";
import { avatarChoices } from "@/lib/avatar";

export const metadata = { title: "Onboarding preview · Pandora" };

// Signed-out preview of the first-run flow (D-196). Saving fails here: there is no account to save to.
export default function WelcomePreview() {
  return <main className="h-dvh"><Onboarding identity={{ provider: "google", account: "preview@example.com" }} name="Ada Lovelace" choices={avatarChoices()} interests={[]} next="/tokens" /></main>;
}
