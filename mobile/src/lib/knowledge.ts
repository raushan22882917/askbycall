import type { IconName } from "@/components/Icon";
import { request } from "./api";

// What the person teaches their AI. The server has the same lists in src/lib/agents/facts.ts.

export const CATEGORIES = [
  ["profile", "Personal Profile", "info", "Name, languages, job, city"],
  ["schedule", "Availability & Schedule", "calendar", "Busy and free hours, when to call back"],
  ["calls", "Call Handling", "call", "What to ask callers, what is urgent"],
  ["people", "People & Contacts", "chat", "Family, friends, colleagues"],
  ["answers", "Approved Answers", "note", "Prices, opening hours, common questions"],
  ["safety", "Emergency & Safety", "shield", "Emergency contacts and what to do"],
] as const satisfies readonly (readonly [string, string, IconName, string])[];
export const PERMISSIONS = [["public", "Everyone"], ["trusted", "Trusted contacts"], ["ask", "Ask me first"], ["private", "Private"]] as const;
export const MEANS = {
  public: "The AI may tell this to any caller.", trusted: "The AI tells this only when a trusted contact calls. A caller’s number can be faked, so do not put secrets here.",
  ask: "The AI does not say this. It takes the question as a message for you.", private: "The AI never uses this in a call.",
} as const;
export type Category = (typeof CATEGORIES)[number][0];
export type Permission = (typeof PERMISSIONS)[number][0];
export type Fact = { id: string; category: Category; content: string; source: "voice" | "text" | "document"; permission: Permission; verification: "pending" | "verified" | "rejected"; updated_at: string };
export type Knowledge = { facts: Fact[]; contacts: { id: string; name: string; phone: string }[]; calendar?: { permission: "public" | "trusted"; synced_at: string } | null; left_out?: boolean };

const send = (method: string, path: string, body?: object) => request<Knowledge>(method, `/api/assistant/${path}`, body);
export const getKnowledge = () => send("GET", "knowledge");
/** Splits the words into notes. They wait for the person's yes. */
export const addKnowledge = (text: string, source: Fact["source"]) => send("POST", "knowledge", { text, source });
export const saveFact = ({ id, content, category, permission }: Fact, approved: boolean) => send("POST", `knowledge/${id}`, { content, category, permission, approved });
export const deleteFact = (id: string) => send("DELETE", `knowledge/${id}`);
export const addContact = (name: string, phone: string) => send("POST", "contacts", { name, phone });
/** Only times are sent, never what an event is about. */
export const connectCalendar = (busy: [string, string][], permission: "public" | "trusted") => send("POST", "calendar", { busy, permission });
/** Newer times for a calendar that is already connected. */
export const refreshCalendar = (busy: [string, string][]) => send("POST", "calendar", { busy });
export const disconnectCalendar = () => send("DELETE", "calendar");
export const deleteContact = (id: string) => send("DELETE", `contacts/${id}`);
