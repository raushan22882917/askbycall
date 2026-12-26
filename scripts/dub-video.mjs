// Dubs the English narration of the demo video into Hindi with the dubbing API of Sarvam Content Studio.
// Start a new job (this uses credits):  npm run dub:video -- narration.wav
// Fetch a job you started before:       npm run dub:video -- --job JOB_ID
// Writes narration-hi.wav and narration-hi.srt into the current folder.
import { readFileSync, writeFileSync } from "node:fs";

const API = "https://api.sarvam.ai/dubbing";

async function ask(path, body) {
  const response = await fetch(API + path, {
    method: body ? "POST" : "GET",
    headers: { "api-subscription-key": process.env.SARVAM_API_KEY, "content-type": "application/json" },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Sarvam dubbing answered ${response.status}: ${(await response.text()).slice(0, 300)}`);
  return (await response.json()).data;
}

async function start(file) {
  const audio = readFileSync(file);
  const job = await ask("/jobs", {
    job_name: "AskByCall demo narration",
    src_lang: "en-IN",
    target_langs: ["hi-IN"],
    num_speakers: 1,
    voice_cloning: false,
    voice_id: "ishita",
    register: "modern-colloquial",
    export_options: ["audio", "srt"],
    disable_watermark: true,
    editor_flow: false,
  });
  const upload = await fetch(job.upload_url, { method: "PUT", headers: { "content-type": "audio/wav", "x-ms-blob-type": "BlockBlob" }, body: audio });
  if (!upload.ok) throw new Error(`The upload answered ${upload.status}`);
  await ask(`/jobs/${job.job_id}/start`, {});
  console.log(`Started. If this stops, fetch it with --job ${job.job_id}`);
  return job.job_id;
}

const [first, second] = process.argv.slice(2);
if (!first || (first === "--job" && !second)) {
  console.error("Usage: npm run dub:video -- narration.wav   or   npm run dub:video -- --job JOB_ID");
  process.exit(1);
}
const id = first === "--job" ? second : await start(first);

for (const until = Date.now() + 20 * 60_000; ; ) {
  const { status, progress } = await ask(`/jobs/${id}/live-status`);
  const files = (await ask(`/jobs/${id}/export-status?limit=100`)).exports ?? [];
  console.log(status, progress ?? "");
  if (status === "failed" || files.some((file) => file.status === "failed")) throw new Error("The dubbing failed");
  if (files.length >= 2 && files.every((file) => file.status === "completed")) {
    for (const file of files) {
      const download = await fetch(file.download_url);
      if (!download.ok) throw new Error(`The download answered ${download.status}`);
      const name = file.export_type === "srt" ? "narration-hi.srt" : "narration-hi.wav";
      writeFileSync(name, Buffer.from(await download.arrayBuffer()));
      console.log("Saved", name);
    }
    break;
  }
  if (Date.now() > until) throw new Error(`Still not ready. Fetch it later with --job ${id}`);
  await new Promise((done) => setTimeout(done, 10_000));
}
