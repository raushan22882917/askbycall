import type { IconName } from "@/components/Icon";
import { request } from "./api";
import type { Person } from "./questions";

// What the person teaches their AI. The server has the same lists in src/lib/agents/facts.ts.

export const CATEGORIES = [
  ["profile", "Personal Profile", "person", "Name, languages, job, city"],
  ["schedule", "Availability & Schedule", "calendar", "Busy and free hours, when to call back"],
  ["calls", "Call Handling", "call", "What to ask callers, what is urgent"],
  ["people", "People & Contacts", "people", "Family, friends, colleagues"],
  ["answers", "Approved Answers", "question", "Prices, opening hours, common questions"],
  ["safety", "Emergency & Safety", "shield", "Emergency contacts and what to do"],
] as const satisfies readonly (readonly [string, string, IconName, string])[];
export const PERMISSIONS = [["public", "Everyone"], ["trusted", "Trusted contacts"], ["ask", "Ask me first"], ["private", "Private"]] as const;
export const MEANS = {
  public: "The AI may tell this to any caller.", trusted: "The AI tells this only when a trusted contact calls. A caller’s number can be faked, so do not put secrets here.",
  ask: "The AI does not say this. It takes the question as a message for you.", private: "The AI never uses this in a call.",
} as const;
export type Category = (typeof CATEGORIES)[number][0];
export type Permission = (typeof PERMISSIONS)[number][0];
export type Fact = { id: string; category: Category; content: string; source: "voice" | "text" | "document"; permission: Permission; verification: "pending" | "verified" | "rejected"; /** The box of the form it was written in. */ field?: string | null; updated_at: string };
export type Hears = "public" | "trusted";
export type Knowledge = { facts: Fact[]; contacts: { id: string; name: string; phone: string }[]; calendar?: { permission: Hears; names?: Hears; /** Events with words. */ named?: number; choice?: string; synced_at: string } | null; left_out?: boolean };

const send = (method: string, path: string, body?: object) => request<Knowledge>(method, `/api/assistant/${path}`, body);
export const getKnowledge = () => send("GET", "knowledge");
/** Splits the words into notes. They wait for the person's yes. */
export const addKnowledge = (text: string, source: Fact["source"], category?: Category) => send("POST", "knowledge", { text, source, category });
export const saveFact = ({ id, content, category, permission }: Fact, approved: boolean) => send("POST", `knowledge/${id}`, { content, category, permission, approved });
/** Puts what was said into the boxes. Nothing is saved until the person has seen it. `box` is what the AI asked about. "missed" means that its answer was not found. */
export const fillForm = (text: string, who?: Person, box?: string) => request<{ filled: Record<string, string>; heard: string; left_out: boolean; missed?: boolean }>("POST", "/api/assistant/form-fill", { text, who, box });
/** What was written in boxes of the form. An empty answer deletes the note. */
export const saveForm = (answers: { field: string; value: string; permission: Permission }[]) => send("POST", "form", { answers });
export const deleteFact = (id: string) => send("DELETE", `knowledge/${id}`);
export const addContact = (name: string, phone: string) => send("POST", "contacts", { name, phone });
/** Only times are sent, never what an event is about. */
type Sent = { busy: [string, string][]; named: [string, string, string][]; days: number; choice?: string };
export const connectCalendar = (sent: Sent, permission: Hears, names: Hears) => send("POST", "calendar", { ...sent, permission, names });
/** Newer times for a calendar that is already connected. */
export const refreshCalendar = (sent: Sent) => send("POST", "calendar", sent);
export const disconnectCalendar = () => send("DELETE", "calendar");
export const deleteContact = (id: string) => send("DELETE", `contacts/${id}`);
