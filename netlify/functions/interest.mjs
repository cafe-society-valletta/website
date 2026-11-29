/* =========================================================
   /.netlify/functions/interest — "Get in on it" staff survey on the STAFF ROOM page (/csstaffroom, Chef 29 Nov 2026).

   POST { name, translation (bool), languages [free text, up to 12], onboarding (bool), support (bool), contact, note, website (honeypot) }
        → adds a row to the Coda table "Staff Interest" in the "Society Nightly Reports" doc (private to management).
   503 { error:"not-configured" } without the token. Uses the same Netlify env CODA_API_TOKEN as comment.mjs. Zero dependencies.
   CORS open so the same page can post from its claude.ai preview copy.
   ========================================================= */
const DOC = "knXFjeUQG_";                 // Society Nightly Reports
const TABLE = "grid-2QDVyJ0Lx2";          // Staff Interest
const COL = { name: "c-fLIylsfr83", received: "c-AMzTt6_Vk3", translation: "c-o56tVF6eM9", languages: "c-IWZCIgxPvh",
              onboarding: "c-6VPjlfWHWg", support: "c-ScIaPXvt7a", contact: "c-yIeSj21bJl", note: "c-gSfXColfgM" };
const H = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store",
            "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" };
const out = (status, body) => new Response(JSON.stringify(body), { status, headers: H });
const clean = (s, max) => String(s ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max);
const recent = new Map();

export default async (req, context) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: H });
  if (req.method !== "POST") return out(405, { error: "method" });
  if (!process.env.CODA_API_TOKEN) return out(503, { error: "not-configured" });
  let b; try { b = await req.json(); } catch { return out(400, { error: "bad-json" }); }
  if (clean(b.website, 200)) return out(200, { ok: true });               // honeypot

  const name = clean(b.name, 80);
  if (name.length < 2) return out(400, { error: "name" });
  const translation = !!b.translation, onboarding = !!b.onboarding, support = !!b.support;
  const languages = (Array.isArray(b.languages) ? b.languages : []).slice(0, 12).map(x => clean(x, 40)).filter(Boolean);
  const contact = clean(b.contact, 120), note = clean(b.note, 1000);
  if (!translation && !onboarding && !support && !note) return out(400, { error: "empty" });

  const ip = (context && context.ip) || req.headers.get("x-nf-client-connection-ip") || "?", t = Date.now();
  const mine = (recent.get(ip) || []).filter(x => t - x < 10 * 60e3);
  if (mine.length >= 5) return out(429, { error: "slow-down" });
  recent.set(ip, [...mine, t]);

  const cells = [
    { column: COL.name, value: name }, { column: COL.received, value: new Date().toISOString() },
    { column: COL.translation, value: translation }, { column: COL.onboarding, value: onboarding }, { column: COL.support, value: support }
  ];
  if (translation && languages.length) cells.push({ column: COL.languages, value: languages.join(", ") });
  if (contact) cells.push({ column: COL.contact, value: contact });
  if (note) cells.push({ column: COL.note, value: note });

  const r = await fetch(`https://coda.io/apis/v1/docs/${DOC}/tables/${TABLE}/rows`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.CODA_API_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ rows: [{ cells }] })
  });
  if (!r.ok) { console.error("coda", r.status, await r.text().catch(() => "")); return out(502, { error: "coda" }); }
  return out(200, { ok: true });
};
