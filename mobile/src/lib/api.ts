import * as SecureStore from "expo-secure-store";
import { forgetChoice } from "./calendarFile";
import Ring from "../../modules/ring";
import SimCalls from "../../modules/simcalls";
import { readProblem, type Line } from "./lines";

export type AiVoice = "female" | "male";
export type Person = { id: string; email: string; first_name: string; language: "hi" | "en"; google: boolean; /** Null until they choose. */ ai_voice?: AiVoice | null; /** False until the setup is done. An older server does not send it. */ set_up?: boolean; /** The SIM that people call. The number is not checked with a code. */ sim?: { phone: string; name: string } | null };
export type Status = "done" | "not_sure" | "not_done";
export type CallRow = { id: string; request: string; age: number; status: Status | null };
export type Card = { place: string; goal: string; questions: string; limits: string; details: string };
export type Result = {
  status: Status; answer: string; why: string | null; proof: { line: string; asked: string | null } | null;
  when: string | null; price: string | null; next_step: string | null;
};
export type CallDetail = { id: string; request: string; card: Card | null; call: string | null; result: Result | null; lines: Line[] | null };

/** Something the person can read and act on. */
export class Problem extends Error {
  constructor(message: string, readonly fields: Record<string, string> = {}, readonly loggedOut = false) {
    super(message);
  }
}

// Our own server. Sarvam's keys never reach the phone.
export const SERVER = process.env.EXPO_PUBLIC_SERVER ?? (__DEV__ ? "http://localhost:3210" : "https://askbycall.autobot360.com");
const KEY = "login";
let token: string | null = null;
let whenLoggedOut = () => {};

export const onLoggedOut = (then: () => void) => void (whenLoggedOut = then);

/** Returns true if someone is logged in on this phone. */
export async function loadLogin() {
  token = await SecureStore.getItemAsync(KEY).catch(() => null);
  return !!token;
}

async function keep(value: string | null) {
  token = value;
  if (value) await SecureStore.setItemAsync(KEY, value, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  else {
    Ring?.turnOff();
    SimCalls?.forget(); // The next person on this phone must not see these calls.
    await SecureStore.deleteItemAsync(KEY);
  }
}

export async function request<T>(method: string, path: string, body?: object): Promise<T> {
  let status = 0;
  let reply: Record<string, unknown> = {};
  try {
    const response = await fetch(SERVER + path, {
      method,
      credentials: "omit",
      headers: { ...(body && { "content-type": "application/json" }), ...(token && { authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(65_000),
    });
    status = response.status;
    reply = await response.json().catch(() => ({}));
  } catch {
    throw new Problem("AskByCall could not be reached. Check your internet, then try again.");
  }
  if (status === 401 && token) {
    await keep(null);
    whenLoggedOut();
    throw new Problem("Please log in again.", {}, true);
  }
  if (status === 429) throw new Problem("All lines are busy. Try again in a minute.");
  const problem = readProblem(reply);
  if (problem) throw new Problem(problem.message, problem.fields);
  if (status < 200 || status > 299) throw new Problem("Something went wrong. Please try again.");
  return reply as T;
}

const app = <T = object>(method: string, path: string, body?: object) => request<T>(method, `/api/app/${path}`, body);

export async function enter(newAccount: boolean, person: { name: string; email: string; password: string }) {
  const reply = await app<{ token: string; user: Person }>("POST", newAccount ? "signup" : "login", person);
  await keep(reply.token);
  return reply.user;
}
export async function enterWithGoogle(proof: string) {
  const reply = await app<{ token: string; user: Person }>("POST", "google", { proof });
  await keep(reply.token);
  return reply.user;
}
export type Feature = "talk" | "phone" | "practice" | "callback" | "plan" | "teach" | "paper" | "report";
export type WalletUse = { service: "talk" | "think" | "backup" | "judge" | "ears" | "dictate" | "voice" | "translate" | "paper" | "agent" | "phone"; amount: number; out: number };
export type WalletEntry = { id: string; kind: "gift" | "recharge" | "use" | "refund"; feature: Feature | null; amount: number; used: WalletUse[]; at: string };
export type Wallet = { on: boolean; /** False until the owner has set up Razorpay. */ pays: boolean; test: boolean; balance: number; low: boolean; packs: number[]; least: number; most: number; month: { feature: Feature; spent: number; times: number }[]; entries: WalletEntry[] };
export const getWallet = () => app<Wallet>("GET", "wallet");
/** Razorpay's page opens in the browser, where the phone's UPI apps can be used. */
export const addMoney = async (rupees: number) => { const { id, page } = await app<{ id: string; page: string }>("POST", "wallet", { rupees }); return { id, page: SERVER + page }; };
export const checkPayment = (id: string) => app<{ state: "paid" | "waiting"; rupees: number }>("GET", `wallet/${id}`);

export const getCalls = () => app<{ user: Person; calls: CallRow[] }>("GET", "calls");
export const addCall = (request: string, since: string) => app("POST", "calls", { request, since });
export const getCall = (id: string) => app<CallDetail>("GET", `calls/${id}`);
export const deleteCall = (id: string) => app("DELETE", `calls/${id}`);
export const writePlan = async (id: string) => (await app<{ card: Card }>("POST", `calls/${id}/plan`, {})).card;
export const startPractice = (id: string, card: Card) => app<{ call: string; variables: Record<string, string> }>("POST", `calls/${id}/start`, card);
export const voiceAddress = async (practice: string) => (await request<{ url: string }>("GET", `/api/practice/${practice}/url`)).url;
export const noteConversation = (practice: string, conversation: string) => app("POST", `practice/${practice}/conversation`, { conversation });
export const finishPractice = (practice: string) => app<{ result: Result; lines: Line[] }>("POST", `practice/${practice}/finish`, {});
export const saveSettings = (name: string, language: string, voice?: AiVoice) => app("POST", "settings", { name, language, voice });
/** The setup is not shown again. */
export const saveSim = ({ phone, name }: { phone: string; name: string }) => app<{ sim: { phone: string; name: string } }>("POST", "sim", { phone, name });
export const finishSetup = () => app("POST", "setup-done", {});
export const chooseVoice = (voice: AiVoice) => app("POST", "voice", { voice });
export async function logOut() {
  await app("POST", "logout", {}).catch(() => {});
  await keep(null);
}
export async function deleteAccount(proof: { password: string } | { google: string }) {
  await app("POST", "delete-account", proof);
  forgetChoice();
  await keep(null);
}

export const explain = (error: unknown) => (error instanceof Problem ? error : new Problem("Something went wrong. Please try again."));
