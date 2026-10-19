import { Onboarding } from "@/app/app/welcome/onboarding";

export const metadata = { title: "Onboarding preview · Pandora" };

// Signed-out preview of the first-run flow (D-196). Continue on step 1 fails here: there is no account to save to.
export default function WelcomePreview() {
  const choices = ["voxel-art/a1", "voxel-bot/a2", "voxel-art/a3", "voxel-bot/a4", "voxel-art/a5", "voxel-bot/a6", "voxel-art/a7", "voxel-bot/a8"];
  return <main className="min-h-dvh"><Onboarding email="preview@example.com" name="Ada Lovelace" choices={choices} interests={[]} startStep={0} next="/tokens" /></main>;
}
