import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { CallList } from "@/components/CallList";
import { KeepFresh } from "@/components/DashNav";
import { listCalls, PAGE } from "@/lib/dashboard";
import { filterQuery, KINDS, RANGES, rangeName, readFilters } from "@/lib/figures";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Calls" };

export default async function History({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const filters = readFilters(await searchParams);
  const { rows, total } = await listCalls(user, filters);
  const filtered = !!filterQuery(filters);
  const pages = Math.ceil(total / PAGE);
  const link = (page: number) => `/dashboard/history${filterQuery(filters, { page })}`;
  return (
    <main className="d-page">
      <KeepFresh />
      <div className="d-head">
        <h1>Calls</h1>
        {rows.length > 0 && <a className="button light" href={`/dashboard/history/export${filterQuery(filters)}`} download>Download for Excel</a>}
      </div>
      <Form action="/dashboard/history" className="d-filters" key={filterQuery(filters)}>
        <div className="field d-search"><label htmlFor="q">Search</label><input id="q" name="q" type="search" defaultValue={filters.q} maxLength={80} placeholder="Name, number or any word that was said" /></div>
        <div className="field"><label htmlFor="kind">Kind</label><select id="kind" name="kind" defaultValue={filters.kind}><option value="">All kinds</option>{Object.entries(KINDS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></div>
        <div className="field"><label htmlFor="days">Time</label><select id="days" name="days" defaultValue={filters.days || ""}><option value="">All time</option>{RANGES.map((days) => <option key={days} value={days}>Last {rangeName(days)}</option>)}</select></div>
        <label className="d-tick"><input type="checkbox" name="needs" value="1" defaultChecked={filters.needs} />Needs me soon</label>
        <button className="button">Search</button>
      </Form>
      {rows.length ? (
        <section className="d-card" aria-label="Calls">
          <p className="meta" role="status">{total} {total === 1 ? "call" : "calls"}{filtered && filters.page === 1 && <>. <Link href="/dashboard/history">Show all</Link></>}</p>
          <CallList calls={rows} />
          {pages > 1 && (
            <nav className="d-pages" aria-label="Pages">
              {filters.page > 1 ? <Link href={link(filters.page - 1)}>Newer</Link> : <span />}
              <span>Page {filters.page} of {pages}</span>
              {filters.page < pages ? <Link href={link(filters.page + 1)}>Older</Link> : <span />}
            </nav>
          )}
        </section>
      ) : (
        <p className="empty" role="status">{filtered ? <>No call matches this. <Link href="/dashboard/history">Show all calls</Link></> : <>No calls yet. <Link href="/dashboard/receptionist">Set up your AI receptionist</Link> and its calls appear here.</>}</p>
      )}
    </main>
  );
}
