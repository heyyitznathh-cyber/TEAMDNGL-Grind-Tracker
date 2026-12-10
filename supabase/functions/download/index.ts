// #TEAMDNGL Grind Tracker: locked download.
// The website (and the app's update check) send an email. If that email is approved in the "access" table,
// this hands back a download link for the newest installer that only works for a few minutes.
// The installer is a release on the PRIVATE app repo, so nobody can download it without coming through here.
//
// Needs one secret (Supabase > Edge Functions > Secrets): GITHUB_TOKEN, a fine-grained GitHub token with
// read-only "Contents" access to heyyitznathh-cyber/TEAMDNGL-Grind-Tracker-App and nothing else.
// SUPABASE_URL and the project keys are filled in by Supabase.
import { createClient } from "npm:@supabase/supabase-js@2";

const REPO = "heyyitznathh-cyber/TEAMDNGL-Grind-Tracker-App";
const PUBLIC_KEY = "sb_publishable_6j6XqUHdhHYN2YtnCoRr3g_U4IytPwx"; // the website's public key (safe to share)
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

async function gh(path: string, accept = "application/vnd.github+json") {
  return await fetch(`https://api.github.com${path}`, {
    headers: {
      Authorization: `Bearer ${Deno.env.get("GITHUB_TOKEN")}`,
      Accept: accept,
      "User-Agent": "TEAMDNGL-Grind-Tracker-download",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    redirect: "manual",
  });
}

// Supabase gives functions their keys in one of two ways, depending on the project's key setup
function fromList(name: string) {
  try {
    const j = JSON.parse(Deno.env.get(name) || "{}");
    return String(j.default || Object.values(j)[0] || "");
  } catch { return ""; }
}
const secretKey = () => fromList("SUPABASE_SECRET_KEYS") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const publicKey = () => fromList("SUPABASE_PUBLISHABLE_KEYS") || Deno.env.get("SUPABASE_ANON_KEY") || "";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);

  let email = "", infoOnly = false;
  try {
    const b = await req.json();
    email = String(b.email ?? "").trim().toLowerCase();
    infoOnly = b.info === true;
  } catch { /* empty body */ }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 200) return json({ error: "Please enter a valid email." }, 400);

  const sbUrl = Deno.env.get("SUPABASE_URL")!;
  let status = "", why = "";
  // 1) read the access list directly (needs the project's secret key)
  try {
    const key = secretKey();
    if (!key) throw new Error("no secret key");
    const sb = createClient(sbUrl, key, { auth: { persistSession: false } });
    const { data: row, error } = await sb.from("access").select("approved").eq("email", email).maybeSingle();
    if (error) throw error;
    status = !row ? "none" : row.approved ? "approved" : "pending";
  } catch (e) { why = String((e as Error).message || e); }
  // 2) otherwise ask the same way the website and the app do (the public access_status check)
  if (!status) {
    try {
      const pub = createClient(sbUrl, req.headers.get("apikey") || publicKey() || PUBLIC_KEY, { auth: { persistSession: false } });
      const r = await pub.rpc("access_status", { p_email: email });
      if (r.error) throw r.error;
      status = String(r.data);
    } catch (e) {
      return json({ error: "Could not check your access. Try again in a moment.", detail: `${why} / ${String((e as Error).message || e)}` }, 500);
    }
  }
  if (status !== "approved") return json({ status: status === "pending" ? "pending" : "none" });
  const sb = createClient(sbUrl, secretKey() || PUBLIC_KEY, { auth: { persistSession: false } }); // for the download log

  // newest published release on the private app repo
  const rel = await gh(`/repos/${REPO}/releases/latest`);
  if (!rel.ok) return json({ error: "The download isn't available right now. Try again later." }, 503);
  const r = await rel.json();
  const asset = (r.assets ?? []).find((a: { name: string }) => a.name.toLowerCase().endsWith(".exe"));
  if (!asset) return json({ error: "The download isn't available right now. Try again later." }, 503);
  const version = String(r.tag_name ?? "").replace(/^v/i, "");
  if (infoOnly) return json({ status: "approved", version, notes: r.body ?? "", file: asset.name });

  // GitHub answers with a short-lived link to the file itself
  const file = await gh(`/repos/${REPO}/releases/assets/${asset.id}`, "application/octet-stream");
  const url = file.headers.get("location");
  if (file.status < 300 || file.status >= 400 || !url) return json({ error: "The download isn't available right now. Try again later." }, 503);

  await sb.from("download_log").insert({ email, version }).then(() => {}, () => {});
  return json({ status: "approved", url, file: asset.name, version });
});
