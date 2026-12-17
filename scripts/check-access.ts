/**
 * Read-only access check against a seeded database. Signs in as demo people and checks what the
 * database lets each of them see or do. It never changes data: every write it tries must be refused.
 * Run: DEMO_PASSWORD=... npm run check:access   (needs .env.local with the Supabase URL and keys)
 */
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/db/types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const password = process.env.DEMO_PASSWORD;
if (!url || !anonKey || !password) throw new Error("Needs NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and DEMO_PASSWORD");

const opts = { db: { schema: "ceda" as const }, auth: { persistSession: false, autoRefreshToken: false } };
const anon = () => createClient<Database, "ceda">(url, anonKey, opts);

async function as(email: string) {
  const c = anon();
  const { error } = await c.auth.signInWithPassword({ email, password: password! });
  if (error) throw new Error(`${email}: ${error.message}`);
  return c;
}

let failed = 0;
function check(name: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
  if (!ok) failed++;
}

async function main() {
  // Public visitor
  const pub = anon();
  const { data: pubIdeas } = await pub.from("ideas").select("id");
  check("Signed-out visitor sees no ideas", (pubIdeas ?? []).length === 0, `${pubIdeas?.length ?? 0} rows`);
  const { error: statsErr } = await pub.rpc("public_stats");
  check("Signed-out visitor can read public totals", !statsErr, statsErr?.message);

  // Innovator: only their own ideas
  const neo = await as("neo@citizen.example");
  const { data: { user: neoUser } } = await neo.auth.getUser();
  const { data: neoIdeas } = await neo.from("ideas").select("id, title, owner_id, stage_key");
  check("Neo sees only his own ideas", (neoIdeas ?? []).length > 0 && neoIdeas!.every((i) => i.owner_id === neoUser!.id), `${neoIdeas?.length} ideas`);
  // An idea still in progress, so a refusal can only mean "not allowed".
  const neoIdea = neoIdeas!.find((i) => !["draft", "awarded", "declined", "withdrawn"].includes(i.stage_key))!;

  const lesego = await as("lesego@citizen.example");
  const { data: peek } = await lesego.from("ideas").select("id").eq("id", neoIdea.id);
  check("Lesego cannot open Neo's idea", (peek ?? []).length === 0);

  // Writes that must be refused (nothing changes if the check passes)
  const { error: jumpErr } = await neo.rpc("transition_idea", { p_idea: neoIdea.id, p_to: "awarded" });
  check("Neo cannot move his own idea to Awarded", !!jumpErr, jumpErr?.message);
  const { data: directRows, error: directErr } = await neo.from("ideas").update({ stage_key: "awarded" }).eq("id", neoIdea.id).select("id");
  check("Neo cannot write the stage directly", !!directErr || (directRows ?? []).length === 0, directErr?.message ?? "0 rows changed");
  const { error: staleErr } = await neo.rpc("withdraw_stale_feedback");
  check("Only the system can run the 30-day withdrawal", !!staleErr && !/Could not find the function/.test(staleErr.message), staleErr?.message);

  // Evaluator: assigned ideas only, no innovator identity
  const kagiso = await as("kagiso@staff.example");
  const { data: { user: kUser } } = await kagiso.auth.getUser();
  const { data: kagisoIdeas } = await kagiso.from("ideas").select("id, title");
  const titles = (kagisoIdeas ?? []).map((i) => i.title);
  check("Kagiso cannot see an idea he isn't assigned (Text-message queue tickets)", !titles.includes("Text-message queue tickets at busy branches"), `${titles.length} visible`);
  // Ground truth from the service role (read only): every idea Kagiso sees must be one he's assigned without a conflict.
  const admin = createClient<Database, "ceda">(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, opts);
  const { data: mine } = await admin.from("assignments").select("idea_id, coi_status").eq("evaluator_id", kUser!.id);
  const allowed = new Set((mine ?? []).filter((a) => a.coi_status !== "declared").map((a) => a.idea_id));
  const extra = (kagisoIdeas ?? []).filter((i) => !allowed.has(i.id));
  check("Every idea Kagiso sees is assigned to him without a conflict", extra.length === 0, extra.length ? `also sees: ${extra.map((i) => i.title).join("; ")}` : `${allowed.size} assigned`);
  const { data: kOk } = await kagiso.rpc("mfa_ok");
  check("Demo evaluator Kagiso is exempt from two-step sign-in", kOk === true);

  // Staff without two-step sign-in are blocked by the database
  const thato = await as("thato@staff.example");
  const { data: tOk } = await thato.rpc("mfa_ok");
  check("Thato (not a demo account) must use two-step sign-in", tOk === false);
  const { data: thatoIdeas } = await thato.from("ideas").select("id");
  check("Thato sees no ideas until he passes two-step sign-in", (thatoIdeas ?? []).length === 0, `${thatoIdeas?.length ?? 0} rows`);

  // Admin cannot score
  const naledi = await as("naledi@staff.example");
  const { error: scoreErr } = await naledi.rpc("submit_scores", { p_idea: neoIdea.id, p_overall: "x" });
  check("Admin Naledi cannot submit scores", !!scoreErr, scoreErr?.message);

  // District totals: committee and reviewers only, and never a count under 5
  const { data: dRows, error: dErr } = await kagiso.rpc("district_report");
  check("Reviewer Kagiso can see district totals", !dErr && (dRows ?? []).length > 0, dErr?.message ?? `${dRows?.length} rows`);
  check("District totals never show a count under 5", (dRows ?? []).every((r) => (r.innovators ?? 5) >= 5 && (r.ideas ?? 5) >= 5));
  const { error: neoDErr } = await neo.rpc("district_report");
  check("Innovator Neo cannot see district totals", !!neoDErr, neoDErr?.message);
  const { error: naDErr } = await naledi.rpc("district_report");
  check("Admin Naledi (not committee or reviewer) cannot see district totals", !!naDErr, naDErr?.message);
  const { error: thDErr } = await thato.rpc("district_report");
  check("Thato cannot see district totals without two-step sign-in", !!thDErr, thDErr?.message);

  // Omang numbers: only the person themselves, never staff (writes here must be refused)
  const { error: omangWrite } = await naledi.from("omang_numbers").insert({ user_id: neoUser!.id, omang: "123456789" });
  check("Admin Naledi cannot write Neo's Omang number", !!omangWrite, omangWrite?.message);
  const { data: omangSeen } = await kagiso.from("omang_numbers").select("user_id").neq("user_id", kUser!.id);
  check("Reviewer Kagiso sees nobody else's Omang number", (omangSeen ?? []).length === 0);

  console.log(failed ?`\n${failed} check(s) failed` : "\nAll checks passed");
  process.exit(failed ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
