import type { Metadata } from "next";
import { DeleteAccount, Logins, ProfileForm } from "@/components/Settings";
import { webClientId } from "@/lib/google";
import { query } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Settings" };

export default async function Settings() {
  const user = await requireUser();
  const [{ password }] = await query<{ password: boolean }>("select password_hash is not null as password from users where id = $1", [user.id]);
  return (
    <main className="d-page settings">
        <h1>Settings</h1>
        <p className="hint">Signed in as {user.email}</p>
        <ProfileForm name={user.first_name} language={user.language} voice={user.ai_voice ?? "female"} />
        <Logins email={user.email} google={user.google} password={password} clientId={webClientId()} />
      <DeleteAccount google={password ? undefined : webClientId()} />
    </main>
  );
}
