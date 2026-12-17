import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ProfileForm, SubscriptionsForm, DeletionForm } from "@/features/idea-detail/forms";

export const metadata = { title: "Your account" };

export default async function AccountPage() {
  const session = await requireUser("/portal/account");
  const supabase = await createClient();
  const [{ data: profile }, { data: subs }, { data: openDeletion }, { data: omangRow }] = await Promise.all([
    supabase.from("profiles").select("full_name, phone, email, district").eq("id", session.userId).maybeSingle(),
    supabase.from("subscriptions").select("email_status_updates, email_new_challenges").eq("user_id", session.userId).maybeSingle(),
    supabase.from("dsr_requests").select("id").eq("user_id", session.userId).eq("kind", "deletion").eq("status", "open").maybeSingle(),
    supabase.from("omang_numbers").select("omang").eq("user_id", session.userId).maybeSingle(),
  ]);

  return (
    <div className="container-page max-w-3xl py-8 sm:py-10">
      <h1 className="text-2xl sm:text-3xl">Your account</h1>

      <section className="card mt-6 p-5" aria-labelledby="profile-h">
        <h2 id="profile-h" className="text-xl">Your details</h2>
        <div className="mt-4">
          <ProfileForm fullName={profile?.full_name ?? ""} phone={profile?.phone ?? ""} email={profile?.email ?? session.email ?? ""} district={profile?.district ?? ""} omang={omangRow?.omang ?? ""} />
        </div>
      </section>

      <section className="card mt-6 p-5" aria-labelledby="alerts-h">
        <h2 id="alerts-h" className="text-xl">Email alerts</h2>
        <div className="mt-4">
          {/* No row yet means the defaults from the database: status updates on, new challenges off. */}
          <SubscriptionsForm statusUpdates={subs?.email_status_updates ?? true} newChallenges={subs?.email_new_challenges ?? false} />
        </div>
      </section>

      <section className="card mt-6 p-5" aria-labelledby="security-h">
        <h2 id="security-h" className="text-xl">Sign-in and security</h2>
        <p className="mt-2">Change your password and manage two-step verification.</p>
        <p className="mt-3"><Link href="/portal/account/security" className="btn btn-secondary">Go to sign-in and security</Link></p>
      </section>

      <section className="card mt-6 p-5" aria-labelledby="data-h">
        <h2 id="data-h" className="text-xl">Your data</h2>
        <p className="mt-2">
          Under Botswana&apos;s data protection law you can get a copy of the data we hold about you, or ask us to delete it.
        </p>
        <div className="mt-4 grid gap-6">
          <div>
            <h3 className="text-lg">Download my data</h3>
            <p className="mt-1 text-sm">A JSON file with your profile, ideas, versions, receipts, messages and consents.</p>
            <p className="mt-3"><a href="/api/account/export" className="btn btn-secondary" download>Download my data</a></p>
          </div>
          <div>
            <h3 className="text-lg">Delete my account</h3>
            <div className="mt-2"><DeletionForm alreadyRequested={!!openDeletion} /></div>
          </div>
        </div>
      </section>
    </div>
  );
}
