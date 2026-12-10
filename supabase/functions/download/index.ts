// #TEAMDNGL Grind Tracker: locked download.
// The website (and the app's update check) send an email. If that email is approved in the "access" table,
// this hands back a download link for the newest installer that only works for a few minutes.
// The installer is a release on the PRIVATE app repo, so nobody can download it without coming through here.
//
// Needs one secret (Supabase > Edge Functions > Secrets): GITHUB_TOKEN, a fine-grained GitHub token with
// read-only "Contents" access to heyyitznathh-cyber/TEAMDNGL-Grind-Tracker-App and nothing else.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are filled in by Supabase.
import { createClient } from "npm:@supabase/supabase-js@2";

const REPO = "heyyitznathh-cyber/TEAMDNGL-Grind-Tracker-App";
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

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const { data: row, error } = await sb.from("access").select("approved").eq("email", email).maybeSingle();
  if (error) return json({ error: "Could not check your access. Try again in a moment." }, 500);
  if (!row) return json({ status: "none" });
  if (!row.approved) return json({ status: "pending" });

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
