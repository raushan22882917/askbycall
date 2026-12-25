import type { Metadata } from "next";
import { DeleteAccount, ProfileForm } from "@/components/Settings";
import { webClientId } from "@/lib/google";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Settings" };

export default async function Settings() {
  const user = await requireUser();
  return (
    <main className="d-page settings">
        <h1>Settings</h1>
        <p className="hint">Signed in as {user.email}</p>
        <ProfileForm name={user.first_name} language={user.language} />
        <DeleteAccount google={user.google ? webClientId() : undefined} />
    </main>
  );
}
