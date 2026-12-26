import "server-only";
import { query } from "./db";
import { readGoogleProof, type GooglePerson } from "./google";
import { loginBlocked, loginSucceeded, signupBlocked } from "./limits";
import { checkPassword, hashPassword } from "./password";
import { readPhoneProof } from "./phone-login";
import { cleanEmail, cleanName, cleanRequest, cleanWaitingSince, passwordProblem, todayInIndia } from "./validate";

// The rules for accounts and calls, shared by the website and the Android app.

export type Errors = Partial<Record<"name" | "email" | "password" | "request" | "since", string>>;
export type Refused = { message?: string; errors?: Errors; /** The number is right but has no account yet, so we ask for a first name. */ fresh?: boolean };

const MAX_TASKS = 100;
export const WAIT = "Too many tries. Please wait 15 minutes, then try again.";
const text = (value: unknown) => (typeof value === "string" ? value : "");

export async function createAccount(input: { name: unknown; email: unknown; password: unknown }): Promise<{ id: string } | Refused> {
  const name = cleanName(input.name);
  const email = cleanEmail(input.email);
  const problem = passwordProblem(input.password);
  const errors: Errors = {};
  if (!name) errors.name = "Enter a first name, up to 40 letters.";
  if (!email) errors.email = "Enter an email address, like name@example.com.";
  if (problem) errors.password = problem;
  if (!name || !email || problem) return { errors };
  if (await signupBlocked()) return { message: "Too many new accounts from this network. Please try again in an hour." };
  const [user] = await query<{ id: string }>(
    "insert into users (first_name, email, password_hash) values ($1, $2, $3) on conflict (email) do nothing returning id",
    [name, email, await hashPassword(text(input.password))],
  );
  return user ?? { errors: { email: "This email already has an account. Log in instead." } };
}

export async function checkLogin(input: { email: unknown; password: unknown }): Promise<{ id: string } | Refused> {
  const email = cleanEmail(input.email);
  const password = text(input.password).slice(0, 200);
  if (!email) return { errors: { email: "Enter an email address, like name@example.com." } };
  if (!password) return { errors: { password: "Enter your password." } };
  if (await loginBlocked(email)) return { message: WAIT };
  const [user] = await query<{ id: string; password_hash: string | null }>("select id, password_hash from users where email = $1", [email]);
  if (!(await checkPassword(password, user?.password_hash))) return { message: "The email or password is not right." };
  await loginSucceeded(email);
  return { id: user.id };
}

const NOT_GOOGLE = "Google could not log you in. Please try again, or use your email.";

/** Logs in with Google, and makes the account the first time. */
export async function enterWithGoogle(proof: unknown): Promise<{ id: string } | Refused> {
  const person = await readGoogleProof(proof);
  return person ? googleAccount(person) : { message: NOT_GOOGLE };
}

export async function googleAccount({ googleId, email, name }: GooglePerson): Promise<{ id: string } | Refused> {
  const find = async () => (await query<{ id: string }>("select id from users where google_id = $1", [googleId]))[0];
  const known = await find();
  if (known) return known;
  if (await signupBlocked()) return { message: "Too many new accounts from this network. Please try again in an hour." };
  const [user] = await query<{ id: string }>(
    "insert into users (first_name, email, google_id) values ($1, $2, $3) on conflict do nothing returning id",
    [name, email, googleId],
  );
  // Never joined to a password account: we do not check emails at sign-up, so someone else may have made that account.
  return user ?? (await find()) ?? { message: "This email already has an account with a password. Log in with your password. Then you can connect Google in Settings on the website." };
}

/** Lets a person with a password also log in with Google. They prove both: the password of this account, and the Google account with the same email. */
export async function connectGoogle(user: { id: string; email: string | null }, proof: unknown, password: unknown): Promise<Refused> {
  const person = await readGoogleProof(proof);
  return person ? linkGoogle(user, person, password) : { message: "Google did not answer. Please try again." };
}

export async function linkGoogle(user: { id: string; email: string | null }, person: GooglePerson, password: unknown): Promise<Refused> {
  if (!user.email) return { message: "This account uses a mobile number." };
  if (person.email !== user.email) return { message: `Choose the Google account ${user.email}. You chose ${person.email}.` };
  if (await loginBlocked(user.email)) return { message: WAIT };
  const [row] = await query<{ password_hash: string | null }>("select password_hash from users where id = $1", [user.id]);
  if (!(await checkPassword(text(password).slice(0, 200), row?.password_hash))) return { errors: { password: "The password is not right. Google was not connected." } };
  await loginSucceeded(user.email);
  const [linked] = await query(
    "update users set google_id = $2 where id = $1 and (google_id is null or google_id = $2) and not exists (select 1 from users where google_id = $2 and id <> $1) returning id",
    [user.id, person.googleId],
  );
  return linked ? {} : { message: "This Google account already belongs to another AskByCall account." };
}

const NOT_CHECKED = "We could not check this number. Please ask for a new code.";

/** Logs in with a mobile number, and makes the account the first time. A new person also gives a first name. */
export async function enterWithPhone(proof: unknown, name?: unknown): Promise<{ id: string } | Refused> {
  const phone = await readPhoneProof(proof);
  return phone ? phoneAccount(phone, name) : { message: NOT_CHECKED };
}

export async function phoneAccount(phone: string, name?: unknown): Promise<{ id: string } | Refused> {
  const find = async () => (await query<{ id: string }>("select id from users where phone = $1", [phone]))[0];
  const known = await find();
  if (known) return known;
  const first = cleanName(name);
  if (!first) return { fresh: true, ...(name === undefined || name === null ? { message: "This number is new here. Enter your first name to make your account." } : { errors: { name: "Enter a first name, up to 40 letters." } }) };
  if (await signupBlocked()) return { message: "Too many new accounts from this network. Please try again in an hour." };
  const [user] = await query<{ id: string }>("insert into users (first_name, phone) values ($1, $2) on conflict do nothing returning id", [first, phone]);
  return user ?? (await find()) ?? { message: "Something went wrong. Please try again." };
}

/** Adds a mobile number to an account that was made with an email or Google. */
export async function connectPhone(userId: string, proof: unknown): Promise<Refused> {
  const phone = await readPhoneProof(proof);
  return phone ? linkPhone(userId, phone) : { message: NOT_CHECKED };
}

export async function linkPhone(userId: string, phone: string): Promise<Refused> {
  const [linked] = await query(
    "update users set phone = $2 where id = $1 and (phone is null or phone = $2) and not exists (select 1 from users where phone = $2 and id <> $1) returning id",
    [userId, phone],
  );
  return linked ? {} : { message: "This number cannot be added. It may belong to another AskByCall account." };
}

export async function saveTask(userId: string, input: { request: unknown; since?: unknown }): Promise<{ id: string } | Refused> {
  const request = cleanRequest(input.request);
  const since = cleanWaitingSince(input.since, todayInIndia());
  if (!request) return { errors: { request: "Write what the call is for, in 3 to 500 letters." } };
  if (!since) return { errors: { since: "Choose today or an earlier date, within two years." } };
  const [task] = await query<{ id: string }>(
    `insert into tasks (user_id, request, waiting_since)
     select $1, $2, $3 where (select count(*) from tasks where user_id = $1) < $4 returning id`,
    [userId, request, since, MAX_TASKS],
  );
  return task ?? { message: `You have ${MAX_TASKS} tasks. Delete one to add another.` };
}

export async function changeSettings(userId: string, input: { name: unknown; language: unknown; voice?: unknown }): Promise<Refused> {
  const name = cleanName(input.name);
  if (!name) return { errors: { name: "Enter a first name, up to 40 letters." } };
  await query("update users set first_name = $1, language = $2, ai_voice = coalesce($4, ai_voice) where id = $3", [name, input.language === "en" ? "en" : "hi", userId, asVoice(input.voice)]);
  return {};
}

const asVoice = (value: unknown) => (value === "female" || value === "male" ? value : null);
/** The first question after signing up: should the AI speak as a woman or as a man? */
export async function chooseVoice(userId: string, value: unknown): Promise<Refused> {
  const voice = asVoice(value);
  if (!voice) return { message: "Please choose Female or Male." };
  await query("update users set ai_voice = $1 where id = $2", [voice, userId]);
  return {};
}

/** Deletes the account and everything in it. Sessions, calls and results go with it. The person proves it is them again first. */
export async function removeAccount(user: { id: string; email: string | null }, password: unknown, google?: unknown, phone?: unknown): Promise<Refused> {
  if (await loginBlocked(user.email ?? user.id)) return { message: WAIT };
  const [row] = await query<{ password_hash: string | null; google_id: string | null; phone: string | null }>("select password_hash, google_id, phone from users where id = $1", [user.id]);
  // Someone who has more than one way may use any of them.
  if (row?.phone && phone) {
    if ((await readPhoneProof(phone)) !== row.phone) return { message: "Use the mobile number of this account. Nothing was deleted." };
  } else if (row?.google_id && google) {
    if ((await readGoogleProof(google))?.googleId !== row.google_id)
      return { message: "Choose the same Google account you log in with. Nothing was deleted." };
  } else if (row?.phone && !row.google_id && !row.password_hash) {
    return { message: "Ask for a code first, so we know it is you. Nothing was deleted." };
  } else if (!row?.password_hash) {
    return { message: "Choose the same Google account you log in with. Nothing was deleted." };
  } else if (!(await checkPassword(text(password).slice(0, 200), row.password_hash)))
    return { errors: { password: "The password is not right. Nothing was deleted." } };
  await query("delete from users where id = $1", [user.id]);
  return {};
}
