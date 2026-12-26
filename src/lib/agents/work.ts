import { AsyncLocalStorage } from "node:async_hooks";

// What each Sarvam service did in one conversation, and how long it took. Only names of jobs and times are kept, no words.

export const JOBS = ["talk", "voice", "ears", "translate", "read", "judge", "backup"] as const;
export type Job = (typeof JOBS)[number];
export type Done = [job: Job, ms: number];
/** `usual` is the middle one of all times, in milliseconds. */
export type Work = { job: Job; times: number; usual: number };

const notebook = new AsyncLocalStorage<Done[]>();

/** Notes a request to Sarvam that worked. A failed one did nothing for the call. */
export async function timed<T>(job: Job, run: () => Promise<T>): Promise<T> {
  const start = performance.now();
  const result = await run();
  notebook.getStore()?.push([job, Math.round(performance.now() - start)]);
  return result;
}

/** Runs something and returns what Sarvam did in it. */
export async function noted<T>(run: () => Promise<T>): Promise<{ result: T; done: Done[] }> {
  const done: Done[] = [];
  return { result: await notebook.run(done, run), done };
}

export function summed(done: unknown): Work[] {
  const all = Array.isArray(done) ? (done as Done[]) : [];
  return JOBS.flatMap((job) => {
    const times = all.filter(([name]) => name === job).map(([, ms]) => ms).sort((a, b) => a - b);
    return times.length ? [{ job, times: times.length, usual: times[Math.floor((times.length - 1) / 2)] }] : [];
  });
}
