import "server-only";
import { inflateRawSync } from "node:zlib";
import { setting } from "../sarvam";
import { used } from "../wallet/meter";

// Reads a price list, menu or leaflet with Sarvam Document AI, so nobody has to type it again.

const JOBS = "https://api.sarvam.ai/doc-ai/v1/job";
export const MOST_BYTES = 4 * 1024 * 1024;
const key = () => ({ "api-subscription-key": setting("SARVAM_API_KEY") });

/** The first bytes decide what a file is, not its name. */
const KINDS = [["pdf", "application/pdf", "25504446"], ["jpg", "image/jpeg", "ffd8ff"], ["png", "image/png", "89504e470d0a1a0a"]] as const;
export type Paper = { bytes: Buffer; ending: string; type: string; /** Word and text files are read here, without Sarvam. */ text?: string };

const MOST_XML = 8 * 1024 * 1024;
/** The words of a Word file. It is a zip, and only its main part is opened. Null when it is something else. */
function readWord(zip: Buffer): string | null {
  try {
    // The list of files is at the end of a zip.
    const end = zip.lastIndexOf(Buffer.from("504b0506", "hex"));
    for (let at = zip.readUInt32LE(end + 16), left = zip.readUInt16LE(end + 10); left > 0; left--) {
      const [method, size, name, extra, note, from] = [zip.readUInt16LE(at + 10), zip.readUInt32LE(at + 20), zip.readUInt16LE(at + 28), zip.readUInt16LE(at + 30), zip.readUInt16LE(at + 32), zip.readUInt32LE(at + 42)];
      if (zip.toString("utf8", at + 46, at + 46 + name) === "word/document.xml") {
        const start = from + 30 + zip.readUInt16LE(from + 26) + zip.readUInt16LE(from + 28);
        const part = zip.subarray(start, start + size);
        const xml = (method === 8 ? inflateRawSync(part, { maxOutputLength: MOST_XML }) : part).toString("utf8");
        return xml.replace(/<w:tab\/>/g, " ").replace(/<\/w:p>|<w:br[^>]*>/g, "\n");
      }
      at += 46 + name + extra + note;
    }
  } catch {}
  return null;
}

function readText(bytes: Buffer): string | null {
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return /[\u0000-\u0008\u000e-\u001f]|^\s*</.test(text) ? null : text; // Web pages and drawings are not notes.
  } catch {
    return null;
  }
}

export function openPaper(input: unknown): Paper | null {
  if (typeof input !== "string" || input.length > Math.ceil(MOST_BYTES / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(input)) return null;
  const bytes = Buffer.from(input, "base64");
  const kind = KINDS.find(([, , start]) => bytes.toString("hex", 0, start.length / 2) === start);
  if (kind) return { bytes, ending: kind[0], type: kind[1] };
  const text = bytes.toString("hex", 0, 4) === "504b0304" ? readWord(bytes) : readText(bytes);
  return text === null ? null : { bytes, ending: "txt", type: "text/plain", text };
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
  const pages = (documents ?? []).flatMap(({ pages }) => pages ?? []);
  used("paper", Math.max(1, pages.length));
  return pages.flatMap(({ blocks }) => blocks ?? []).map(({ text }) => (typeof text === "string" ? text : "")).filter(Boolean).join("\n");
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
