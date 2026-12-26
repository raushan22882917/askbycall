"use server";

import { revalidatePath } from "next/cache";
import { planDay, type DayPlan } from "@/lib/planner";
import { redirect } from "next/navigation";
import { changeSettings, checkLogin, connectGoogle, connectPhone, createAccount, enterWithGoogle, enterWithPhone, removeAccount, saveTask, type Errors } from "@/lib/accounts";
import { query } from "@/lib/db";
import { deleteSession, saveKnowledge, saveStatus, setReminder } from "@/lib/agents/sessions";
import { askForLine, leaveLine } from "@/lib/lines";
import { endSession, requireUser, startSession } from "@/lib/session";
import { isUuid } from "@/lib/validate";

export type FormState = {
  message?: string;
  ok?: boolean;
  errors?: Errors;
  /** The mobile number is checked but new, so the form asks for a first name. */
  fresh?: boolean;
  values?: { name?: string; email?: string; request?: string; since?: string };
};

const field = (form: FormData, name: string) => String(form.get(name) ?? "");

/** Saves the task typed on the landing page before the person had an account. */
async function saveCarriedTask(userId: string, form: FormData) {
  if (form.get("task")) await saveTask(userId, { request: form.get("task") });
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const account = await createAccount({ name: form.get("name"), email: form.get("email"), password: form.get("password") });
  if (!("id" in account)) return { ...account, values: { name: field(form, "name").slice(0, 80), email: field(form, "email").slice(0, 254) } };
  await saveCarriedTask(account.id, form);
  await startSession(account.id);
  redirect("/dashboard");
}

export async function logIn(_: FormState, form: FormData): Promise<FormState> {
  const account = await checkLogin({ email: form.get("email"), password: form.get("password") });
  if (!("id" in account)) return { ...account, values: { email: field(form, "email").slice(0, 254) } };
  await saveCarriedTask(account.id, form);
  await endSession();
  await startSession(account.id);
  redirect("/dashboard");
}

/** Logs in with Google, or makes the account the first time. The app uses the same rule. */
export async function continueWithGoogle(_: FormState, form: FormData): Promise<FormState> {
  const account = await enterWithGoogle(form.get("proof"));
  if (!("id" in account)) return account;
  await saveCarriedTask(account.id, form);
  await endSession();
  await startSession(account.id);
  redirect("/dashboard");
}

/** Logs in with a mobile number and a code, or makes the account the first time. The app uses the same rule. */
export async function continueWithPhone(_: FormState, form: FormData): Promise<FormState> {
  const account = await enterWithPhone(form.get("proof"), form.get("name"));
  if (!("id" in account)) return account;
  await saveCarriedTask(account.id, form);
  await endSession();
  await startSession(account.id);
  redirect("/dashboard");
}

/** For someone who joined with an email or Google and wants to use their mobile number. */
export async function addPhone(_: FormState, form: FormData): Promise<FormState> {
  const refused = await connectPhone((await requireUser()).id, form.get("proof"));
  if (refused.errors || refused.message) return refused;
  revalidatePath("/dashboard/settings");
  return { ok: true };
}

/** For someone who joined with a password and wants to use Google too. */
export async function addGoogle(_: FormState, form: FormData): Promise<FormState> {
  const refused = await connectGoogle(await requireUser(), form.get("proof"), form.get("password"));
  if (refused.errors || refused.message) return refused;
  revalidatePath("/dashboard/settings");
  return { ok: true };
}

export async function logOut() {
  await endSession();
  redirect("/");
}

export async function addTask(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const saved = await saveTask(user.id, { request: form.get("request"), since: form.get("since") });
  if (!("id" in saved)) return { ...saved, values: { request: field(form, "request").slice(0, 600), since: field(form, "since") } };
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}

export async function deleteTask(form: FormData) {
  const user = await requireUser();
  const id = form.get("id");
  if (isUuid(id)) await query("delete from tasks where id = $1 and user_id = $2", [id, user.id]);
  revalidatePath("/dashboard", "layout");
}

export async function saveSettings(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const refused = await changeSettings(user.id, { name: form.get("name"), language: form.get("language"), voice: form.get("voice") });
  if (refused.errors) return refused;
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "Saved." };
}

export type ReceptionistState = { ok?: boolean; errors?: { knowledge?: string; wishes?: string }; values?: { knowledge: string; wishes: string } };

export async function saveReceptionist(_: ReceptionistState, form: FormData): Promise<ReceptionistState> {
  const user = await requireUser();
  const values = { knowledge: field(form, "knowledge").slice(0, 20_000), wishes: field(form, "wishes").slice(0, 20_000) };
  const { errors } = await saveKnowledge(user, values);
  if (errors) return { errors, values };
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}

/** What callers hear right now. */
export async function setRightNow(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const choice = field(form, "choice");
  const text = choice === "own" ? field(form, "own") : choice;
  if (choice === "own" && !text.trim()) return { message: "Write what the AI should tell callers." };
  const saved = await saveStatus(user, { text, minutes: Number(field(form, "minutes")) || null });
  if ("problem" in saved) return { message: saved.problem };
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}

export async function deleteAnswered(form: FormData) {
  const user = await requireUser();
  const id = form.get("id");
  if (isUuid(id)) await deleteSession(user, id);
  redirect("/dashboard/history");
}

export async function markReminder(form: FormData) {
  const user = await requireUser();
  const id = form.get("id");
  if (isUuid(id)) await setReminder(user, id, form.get("done") === "1");
  revalidatePath("/dashboard", "layout");
}

export async function makeDayPlan(): Promise<DayPlan> {
  return planDay(await requireUser());
}

export async function requestLine() {
  await askForLine(await requireUser());
  revalidatePath("/dashboard", "layout");
}

export async function disconnectLine() {
  await leaveLine(await requireUser());
  revalidatePath("/dashboard", "layout");
}

export async function deleteAccount(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const refused = await removeAccount(user, form.get("password"), form.get("proof"), form.get("phone-proof"));
  if (refused.errors || refused.message) return refused;
  await endSession();
  redirect("/");
}
