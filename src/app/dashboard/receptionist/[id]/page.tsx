import { redirect } from "next/navigation";

// Calls moved to the history. Old links still work.
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/dashboard/history/${encodeURIComponent((await params).id)}`);
}
