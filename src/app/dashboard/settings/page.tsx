import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { DeleteAccount, ProfileForm } from "@/components/Settings";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Settings" };

export default async function Settings() {
  const user = await requireUser();
  return (
    <>
      <Header user={user} />
      <main className="wrap settings">
        <h1>Settings</h1>
        <p className="hint">Signed in as {user.email}</p>
        <ProfileForm name={user.first_name} language={user.language} />
        <DeleteAccount />
      </main>
    </>
  );
}
