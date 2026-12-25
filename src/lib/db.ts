import "server-only";
import pg from "pg";

// Keep one pool across hot reloads in development.
const store = globalThis as unknown as { askbycallPool?: pg.Pool };

function pool() {
  if (!store.askbycallPool) {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing");
    store.askbycallPool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
  }
  return store.askbycallPool;
}

export async function query<T extends pg.QueryResultRow>(text: string, values: unknown[] = []) {
  const result = await pool().query<T>(text, values);
  return result.rows;
}

/** Runs the steps one at a time across the whole app, so two quick taps cannot both pass a limit. */
export async function oneAtATime<T>(lock: number, work: (run: typeof query) => Promise<T>) {
  const client = await pool().connect();
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock($1)", [lock]);
    const result = await work(async (text, values = []) => (await client.query(text, values)).rows as never);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
