import Link from "next/link";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { AdminNav, PageTitle } from "@/features/admin/admin-nav";
import { ToggleRow } from "@/features/admin/settings-forms";

export const metadata: Metadata = { title: "AI switches and settings" };

const AI_DESCRIPTIONS: Record<string, string> = {
  evaluator_brief: "Quotes evidence from the idea for each criterion. It never scores.",
  submission_coach: "Asks the questions a credit officer would ask while someone writes. It never rewrites their idea.",
  after_hours_assistant: "Answers visitors outside chat hours, from published FAQs only.",
};

export default async function AiSettingsPage() {
  await requireRole(["admin"], "/staff/admin/ai");
  const supabase = await createClient();
  const [{ data: flags }, { data: settings }] = await Promise.all([
    supabase.from("ai_feature_flags").select("key, label, enabled, updated_at").order("label"),
    supabase.from("app_settings").select("key, value"),
  ]);
  const setting = (key: string, fallback: boolean) => {
    const row = settings?.find((s) => s.key === key);
    return row ? row.value === true : fallback;
  };

  return (
    <div className="container-page max-w-3xl py-8">
      <AdminNav current="/staff/admin" />
      <p className="mb-2 text-sm"><Link href="/staff/admin">Configuration</Link></p>
      <PageTitle title="AI switches and settings" intro="Changes take effect immediately. Toggling is audited: the audit trail records who switched what, and when." />

      <section className="card mb-6 p-5" aria-labelledby="h-ai">
        <h2 id="h-ai" className="text-lg">AI features</h2>
        <p className="mt-1 text-sm text-muted">The platform keeps working with any feature off; people see “AI assistant unavailable, you can continue”.</p>
        <div className="mt-2">
          {(flags ?? []).map((f) => (
            <ToggleRow key={f.key} kind="ai" settingKey={f.key} label={f.label} enabled={f.enabled}
              description={`${AI_DESCRIPTIONS[f.key] ?? ""} Last changed ${formatDate(f.updated_at, true)}.`} />
          ))}
        </div>
      </section>

      <section className="card p-5" aria-labelledby="h-settings">
        <h2 id="h-settings" className="text-lg">Settings</h2>
        <div className="mt-2">
          <ToggleRow kind="setting" settingKey="require_staff_mfa" label="Require MFA for staff"
            enabled={setting("require_staff_mfa", true)}
            description="Staff roles only work after signing in with an authenticator app. Keep this on outside local testing." />
          <ToggleRow kind="setting" settingKey="chat_always_open" label="Evaluation mode: chat always open"
            enabled={setting("chat_always_open", false)}
            description="Live chat stays open outside business hours so it can be tried at any time. Turn it off for normal service hours." />
        </div>
      </section>
    </div>
  );
}
