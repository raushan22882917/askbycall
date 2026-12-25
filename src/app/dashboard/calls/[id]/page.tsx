import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Header } from "@/components/Header";
import { PracticeCall } from "@/components/PracticeCall";
import type { Card } from "@/lib/card";
import { query } from "@/lib/db";
import type { Line, Result } from "@/lib/proof";
import { requireUser } from "@/lib/session";
import { isUuid } from "@/lib/validate";

export const metadata: Metadata = { title: "Practice call" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [task] = await query<{ request: string; card: Card | null }>("select request, card from tasks where id = $1 and user_id = $2", [id, user.id]);
  if (!task) notFound();
  const [last] = await query<{ result: Result; transcript: Line[] }>(
    "select result, transcript from practice_calls where task_id = $1 and user_id = $2 and result is not null order by started_at desc limit 1",
    [id, user.id],
  );
  return (
    <>
      <Header user={user} />
      <main className="wrap practice">
        <Link href="/dashboard" className="back">All calls</Link>
        <h1 dir="auto">{task.request}</h1>
        <PracticeCall taskId={id} saved={task.card} last={last ? { result: last.result, lines: last.transcript } : null} />
      </main>
    </>
  );
}
