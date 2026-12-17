import Link from "next/link";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { AdminNav, PageTitle } from "@/features/admin/admin-nav";
import { AddHolidayForm, HolidayActions, HoursForm } from "@/features/admin/settings-forms";

export const metadata: Metadata = { title: "Chat hours and holidays" };

export default async function HoursPage() {
  await requireRole(["admin"], "/staff/admin/hours");
  const supabase = await createClient();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Gaborone" }).format(new Date());
  const [{ data: hours }, { data: holidays }] = await Promise.all([
    supabase.from("business_hours").select("dow, opens, closes").order("dow"),
    supabase.from("holidays").select("day, name, confirmed").gte("day", today).order("day"),
  ]);

  return (
    <div className="container-page max-w-4xl py-8">
      <AdminNav current="/staff/admin" />
      <p className="mb-2 text-sm"><Link href="/staff/admin">Configuration</Link></p>
      <PageTitle title="Chat hours and holidays" intro="Live chat is staffed during these hours, in Gaborone time. Outside them, and on holidays, visitors see the after-hours message and can leave a ticket. Every change is recorded in the audit trail." />

      <section className="card mb-6 p-5" aria-labelledby="h-hours">
        <h2 id="h-hours" className="text-lg">Opening hours</h2>
        <div className="mt-3"><HoursForm hours={hours ?? []} /></div>
      </section>

      <section className="card p-5" aria-labelledby="h-hol">
        <h2 id="h-hol" className="text-lg">Public holidays</h2>
        <p className="mt-1 text-sm text-muted">Mark a holiday confirmed once it is published in the Government Gazette. Past holidays are hidden.</p>
        <div className="mt-4"><AddHolidayForm /></div>
        {(holidays ?? []).length === 0 ? <p className="mt-4">No upcoming holidays. Add the next one above.</p> : (
          <ul className="mt-4">
            {holidays!.map((h) => (
              <li key={h.day} className="flex flex-wrap items-center justify-between gap-3 border-b border-rule py-3 last:border-0">
                <div>
                  <p className="font-semibold">{h.name}</p>
                  <p className="text-sm text-muted">
                    {formatDate(`${h.day}T12:00:00+02:00`)} · {h.confirmed ? <span className="text-positive">Confirmed</span> : "Not confirmed yet"}
                  </p>
                </div>
                <HolidayActions day={h.day} name={h.name} confirmed={h.confirmed} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
