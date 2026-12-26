import "server-only";
import { setting } from "../sarvam";

// Reads a price list, menu or leaflet with Sarvam Document AI, so nobody has to type it again.

const JOBS = "https://api.sarvam.ai/doc-ai/v1/job";
export const MOST_BYTES = 4 * 1024 * 1024;
const key = () => ({ "api-subscription-key": setting("SARVAM_API_KEY") });

/** The first bytes decide what a file is, not its name. */
const KINDS = [["pdf", "application/pdf", "25504446"], ["jpg", "image/jpeg", "ffd8ff"], ["png", "image/png", "89504e470d0a1a0a"]] as const;
export type Paper = { bytes: Buffer; ending: string; type: string };

export function openPaper(input: unknown): Paper | null {
  if (typeof input !== "string" || input.length > Math.ceil(MOST_BYTES / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(input)) return null;
  const bytes = Buffer.from(input, "base64");
  const kind = KINDS.find(([, , start]) => bytes.toString("hex", 0, start.length / 2) === start);
  return kind ? { bytes, ending: kind[0], type: kind[1] } : null;
}

type Block = { text?: unknown; type?: unknown };

/** The words of every page, in reading order. The file's own name is never sent. */
export async function readPaper({ bytes, ending, type }: Paper): Promise<string> {
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(bytes)], { type }), `page.${ending}`);
  form.append("language", "hi-IN"); // It also reads English on the same page.
  form.append("output_format", "md");
  const started = await fetch(`${JOBS}/parse`, { method: "POST", headers: key(), body: form, signal: AbortSignal.timeout(30_000) });
  if (!started.ok) throw new Error(`Sarvam Document AI answered ${started.status}`);
  const job = `${JOBS}/${encodeURIComponent(String((await started.json()).job_id))}`;
  const get = async (what: string) => {
    const response = await fetch(`${job}/${what}`, { headers: key(), signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error(`Sarvam Document AI answered ${response.status}`);
    return response.json();
  };
  for (const end = Date.now() + 50_000; ; ) {
    await new Promise((done) => setTimeout(done, 1200));
    const { status } = await get("status");
    if (status === "completed" || status === "partially_completed") break;
    if (status === "failed" || status === "rejected") throw new Error(`Sarvam Document AI job ${status}`);
    if (Date.now() > end) throw new Error("Sarvam Document AI took too long");
  }
  const { documents } = (await get("results")) as { documents?: { pages?: { blocks?: Block[] }[] }[] };
  return (documents ?? []).flatMap(({ pages }) => pages ?? []).flatMap(({ blocks }) => blocks ?? []).map(({ text }) => (typeof text === "string" ? text : "")).filter(Boolean).join("\n");
}

const ENTITIES: Record<string, string> = { amp: "&", lt: " ", gt: " ", quot: '"', "#39": "'", nbsp: " " };

/** Tables become lines such as "Blouse, ₹450, 4", which are easy to check and to read aloud. */
export function cleanPaper(text: string) {
  return text
    .replace(/<\/t[dh]>\s*<t[dh][^>]*>/gi, " | ")
    .replace(/<\/tr>|<br\s*\/?>|<\/p>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(#?\w+);/g, (all, name: string) => ENTITIES[name] ?? all)
    .split("\n")
    .filter((line) => !/^[\s|:-]+$/.test(line))
    .map((line) => line.replace(/^\s*#+\s*|\*\*|!\[[^\]]*\]\([^)]*\)/g, "").split("|").map((part) => part.trim()).filter(Boolean).join(", ").replace(/\s+/g, " "))
    .filter(Boolean)
    .join("\n");
}
