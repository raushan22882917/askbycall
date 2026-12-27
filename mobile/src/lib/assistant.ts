import type { Person } from "./questions";
import { request } from "./api";
import type { Line } from "./lines";

// The two AI assistants: one answers calls for the person, the other makes calls for them.

export type Kind = "incoming" | "outgoing";
/** The languages the assistants speak. The server has the same list in src/lib/agents/language.ts. */
export const LANGUAGES = [["hi", "Hindi"], ["en", "English"], ["bn", "Bengali"], ["gu", "Gujarati"], ["kn", "Kannada"], ["ml", "Malayalam"], ["mr", "Marathi"], ["od", "Odia"], ["pa", "Punjabi"], ["ta", "Tamil"], ["te", "Telugu"]] as const;
export type Language = (typeof LANGUAGES)[number][0];
export type Action = "book" | "change" | "cancel";
export type Plan = { contact: string; phone: string; purpose: string; questions: string[]; language: Language; when: string; limits: string; share: string; allowed: Action[] };

export type IncomingReport = {
  kind: "incoming"; summary: string; caller_name: string | null; caller_phone: string | null; organization: string | null; reason: string | null; message: string | null;
  when: string | null; amount: string | null; commitment: string | null; urgency: "normal" | "soon" | "urgent"; follow_up_date: string | null; actions: string[]; check: string[]; spam?: boolean;
};
export type OutgoingReport = {
  kind: "outgoing"; status: "done" | "partly" | "not_done" | "no_answer"; summary: string; answers: { question: string; answer: string | null; words: string | null }[];
  availability: string | null; when: string | null; price: string | null; extra: string | null; agreed: { action: Action; words: string; sure?: number } | null; unasked?: { action: Action; words: string };
  next: string | null; follow_up_date: string | null; needs_you: string | null; check: string[];
};

export type Turn = { turn: number; say: string; heard?: string | null; language: Language; end: boolean; audio: string | null };
export type SessionDetail = {
  id: string; kind: Kind; task_id: string | null; language: Language; started_at: string; ended: boolean; seconds: number | null; contact: string | null; phone: string | null; from?: string | null; real?: boolean; minutes?: Minutes | null; lead_id?: string | null;
  report: IncomingReport | OutgoingReport | null; lines: { speaker: "ai" | "person"; content: string; translation?: string | null; second?: number | null }[]; reminders: { id: string; content: string; due_on: string | null; done: boolean }[];
};
export type SessionRow = { id: string; kind: Kind; task_id?: string | null; started_at: string; contact: string | null; summary: string | null; urgency: IncomingReport["urgency"] | null; status: OutgoingReport["status"] | null; caller?: string | null; phone?: string | null; about?: string | null; seconds?: number | null; missed?: boolean };
export type Reminder = { id: string; session_id: string; content: string; due_on: string | null; late: boolean | null };
export type Counts = { incoming: number; outgoing: number; completed: number };
export type Overview = { counts: Counts; leads?: { open: number; hot: number }; settings: { language: Language; note: string; handling?: Handling | null; status?: Status | null }; sessions: SessionRow[]; tasks: { id: string; request: string; status: string; contact: string; when?: string | null }[]; reminders: Reminder[]; callback?: Waiting | null };
/** How the AI answers calls. `days` starts at 0 for Sunday, and the times look like 09:00. */
export type Handling = {
  when: "always" | "unanswered" | "unavailable" | "schedule"; days: number[]; from: string; to: string;
  style: "friendly" | "formal" | "brief"; collect: ("name" | "company" | "reason" | "time" | "number")[]; reminders: boolean;
  /** What kind of person it is. It only suggests the questions. */ person?: Person; questions?: string[]; /** Missing: each note says who may hear it. */ sharing?: "trusted" | "private";
};
/** The AI has a result and wants to tell it. */
export type Waiting = { id: string; contact: string | null; kind: Kind; summary: string };
/** What the person decided in that talk. `words` are their own. A new call is only a plan, in `task`. */
export type Callback = {
  id: string; session: string; contact: string | null; summary: string; lines: SessionDetail["lines"];
  answer: { wish: "nothing" | "call" | "remind"; note: string; words: string | null; due_on: string | null; task: string | null; reminded: boolean } | null;
};
export type TaskDetail = { id: string; request: string; plan: Plan; status: "draft" | "approved" | "cancelled"; sessions: { id: string; started_at: string; status: string | null }[] };

const assistant = <T = object>(method: string, path: string, body?: object) => request<T>(method, `/api/assistant/${path}`, body);

export const getOverview = () => assistant<Overview>("GET", "overview");
export const saveAssistant = (language: Language, note: string, handling: Handling) => assistant("POST", "settings", { language, note, handling });
export const sendVoiceNote = async (audio: string) => (await assistant<{ text: string }>("POST", "voice-note", { audio })).text;
export const addTask = async (words: string, chosen: { when?: string; language?: Language; contact?: string; phone?: string }) => (await assistant<{ id: string }>("POST", "tasks", { request: words, ...chosen })).id;
export const getTask = (id: string) => assistant<TaskDetail>("GET", `tasks/${id}`);
export const approveTask = (id: string, plan: Plan) => assistant("POST", `tasks/${id}/approve`, { plan });
/** The AI does the call alone, and rings the person when it is done. */
export const runTask = (id: string, plan: Plan) => assistant<{ id: string }>("POST", `tasks/${id}/run`, { plan });
export const newRingKey = async () => (await assistant<{ key: string }>("POST", "ring-key", {})).key;
export const getCallback = (id: string) => assistant<Callback>("GET", `callbacks/${id}`);
export const finishCallback = (id: string) => assistant<Callback>("POST", `callbacks/${id}/finish`, {});
export const closeCallback = (id: string) => assistant("POST", `callbacks/${id}/close`, {});
/** The talk itself works the same in both cases. */
export const WIRES = {
  call: { start: (kind: Kind, task?: string) => startTalk(kind, task), turn: (id: string, turn: Parameters<typeof takeTurn>[1]) => takeTurn(id, turn), finish: (id: string): Promise<unknown> => finishTalk(id) },
  back: { start: (id: string) => assistant<Turn & { id: string }>("POST", `callbacks/${id}/start`, {}), turn: (id: string, turn: object) => assistant<Turn>("POST", `callbacks/${id}/turn`, turn), finish: (id: string): Promise<unknown> => finishCallback(id) },
};
/** Real calls: only when the server says they are open. */
export type RealCall = { id: string; state: "waiting" | "calling" | "done" | "failed" | "stopped"; due_at: string };
export const getCalling = () => assistant<{ on: boolean; from: number; to: number }>("GET", "calling").catch(() => ({ on: false, from: 9, to: 21 })); // An older server does not know it.
export const getRealCall = async (id: string) => (await assistant<{ call: RealCall | null }>("GET", `tasks/${id}/real`)).call;
export const askRealCall = async (id: string, plan: Plan, at: string | null) => (await assistant<{ call: RealCall }>("POST", `tasks/${id}/real`, { plan, at })).call;
export const stopRealCall = async (id: string) => (await assistant<{ call: RealCall | null }>("POST", `tasks/${id}/stop`, {})).call;
export const cancelTask = (id: string) => assistant("POST", `tasks/${id}/cancel`, {});
export const startTalk = (kind: Kind, task?: string) => assistant<Turn & { id: string }>("POST", "sessions", { kind, task });
export const takeTurn = (id: string, turn: { turn: number; audio?: string; text?: string; interrupted?: boolean }) => assistant<Turn>("POST", `sessions/${id}/turn`, turn);
export const finishTalk = (id: string) => assistant<SessionDetail>("POST", `sessions/${id}/finish`, {});
export const getTalk = (id: string) => assistant<SessionDetail>("GET", `sessions/${id}`);
export const deleteTalk = (id: string) => assistant("DELETE", `sessions/${id}`);
export const addReminder = (id: string, content: string, due_on: string | null) => assistant("POST", `sessions/${id}/reminders`, { content, due_on });
export const setReminder = (id: string, done: boolean) => assistant("POST", `reminders/${id}`, { done });

/** The number the AI answers, and what the person taught it. */
export type MyLine = { state: "none" | "asked" } | { state: "ready"; number: string; /** Everyone uses this number. */ shared?: true; /** The wallet has no credit, so the AI takes no calls. */ empty?: true };
/** What callers hear right now. `until` is a moment, or null until it is changed. */
export type Status = { text: string; until: string | null };
export type Receptionist = { line: MyLine; knowledge: string; wishes: string; status?: Status | null };
export const getReceptionist = () => request<Receptionist>("GET", "/api/app/receptionist");
/** Reads a price list or menu. The person checks the text before it is saved. */
export const readPaper = (file: string) => request<{ text: string; left_out: boolean }>("POST", "/api/paper", { file });
export const teachReceptionist = (knowledge: string, wishes: string) => request("POST", "/api/app/receptionist", { knowledge, wishes });
export const saveStatus = async (text: string, minutes: number | null) => (await request<{ status: Status | null }>("POST", "/api/app/status", { text, minutes })).status;
export const recentEnd = ({ until }: Status) => (until ? `until ${recently(until)}` : "until you change it");
export const askForNumber = async () => (await request<{ line: MyLine }>("POST", "/api/app/line", {})).line;
/** Tells the server that the next call to the AI's number is the person adding it to their own call. */
export const joinCall = async () => (await request<{ number: string }>("POST", "/api/app/join", {})).number;
export const leaveNumber = async () => (await request<{ line: MyLine }>("DELETE", "/api/app/line")).line;

export const asLines = (lines: SessionDetail["lines"]): Line[] => lines.map((line) => ({ role: line.speaker === "ai" ? "assistant" : "user", content: line.content, translation: line.translation, second: line.second }));
/** "2026-12-26" as "Sat 26 Dec". */
export const day = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
export const moment = (time: string) => new Date(time).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
/** "Today, 10:24 AM", "Yesterday, 6:30 PM" or "26 Dec, 6:30 PM". */
export function recently(time: string) {
  const then = new Date(time);
  const ago = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(time).setHours(0, 0, 0, 0)) / 86_400_000);
  const clock = then.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }).toUpperCase();
  return `${ago === 0 ? "Today" : ago === 1 ? "Yesterday" : ago === -1 ? "Tomorrow" : then.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}, ${clock}`;
}

/** The minutes of a call, written by the AI. "you" is the person with the app, "them" is the other side. */
export type Minutes = { title: string; points: string[]; decisions: { text: string; words: string }[]; tasks: { text: string; who: "you" | "them"; due_on: string | null }[]; open: string[] };
export const STAGES = [["new", "New"], ["contacted", "Contacted"], ["won", "Won"], ["lost", "Lost"]] as const;
export type Stage = (typeof STAGES)[number][0];
/** Someone who may become a customer. Everything here was said in a call. */
export type Lead = {
  id: string; stage: Stage; created_at: string; updated_at: string; name: string | null; phone: string | null; company: string | null; wants: string; budget: string | null; timing: string | null;
  interest: "hot" | "warm" | "cold"; next: string | null; words: string; calls: number;
};
export type LeadDetail = Lead & { sessions: { id: string; kind: Kind; started_at: string; summary: string | null }[] };
export const writeMinutes = (id: string) => assistant<SessionDetail>("POST", `sessions/${id}/minutes`, {});
export const getLeads = async () => (await assistant<{ leads: Lead[] }>("GET", "leads")).leads;
export const getLead = (id: string) => assistant<LeadDetail>("GET", `leads/${id}`);
export const setStage = (id: string, stage: Stage) => assistant("POST", `leads/${id}`, { stage });
export const deleteLead = (id: string) => assistant("DELETE", `leads/${id}`);
export const leadName = (lead: Pick<Lead, "name" | "company" | "phone">) => lead.name ?? lead.company ?? lead.phone ?? "Unknown caller";
