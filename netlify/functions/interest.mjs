/* =========================================================
   /.netlify/functions/interest — "Get in on it" staff survey on the STAFF ROOM page (/csstaffroom, Chef 29 Nov 2026).

   POST { kind:"feedback", feedback, topic ("App"|"Website"), page, name?, contact?, website } (FEEDBACK button, Chef 29 Nov) → same table, Type = Feedback.
   POST { kind:"enquiry", bar, role, contact, heard?, ref?, site } (ENQUIRE on /staffroom, Chef 29 Nov) → Type = Pilot enquiry.
   POST { kind:"lite", name, email, site } (TELL ME WHEN LITE DROPS on /staffroom) → Type = LITE waitlist.
   POST { name, translation (bool), languages [free text, up to 12], onboarding (bool), support (bool), contact, note, website (honeypot) }
        → adds a row to the Coda table "Staff Interest" in the "Society Nightly Reports" doc (private to management).
   503 { error:"not-configured" } without the token. Uses the same Netlify env CODA_API_TOKEN as comment.mjs. Zero dependencies.
   CORS open so the same page can post from its claude.ai preview copy.
   ========================================================= */
const DOC = "knXFjeUQG_";                 // Society Nightly Reports
const TABLE = "grid-2QDVyJ0Lx2";          // Staff Interest
const COL = { name: "c-fLIylsfr83", received: "c-AMzTt6_Vk3", translation: "c-o56tVF6eM9", languages: "c-IWZCIgxPvh",
              onboarding: "c-6VPjlfWHWg", support: "c-ScIaPXvt7a", contact: "c-yIeSj21bJl", note: "c-gSfXColfgM",
              type: "c-UkUC9B4xlT", feedback: "c-5HgbIkzvt6", topic: "c-IWjEN3ZCrO", page: "c-igpbQn5wGJ",
              bar: "c-_tmrIrm3xZ", role: "c-wn4n11may4", heard: "c-PC2IQ_ife_", ref: "c-kGt9W1FItJ", site: "c-GoDqIMS5H5" };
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

  const site = ["csstaffroom", "staffroom"].includes(b.site) ? [{ column: COL.site, value: b.site }] : [];
  if (b.kind === "enquiry" || b.kind === "lite") {
    const isEnq = b.kind === "enquiry", now = new Date().toISOString();
    const bar = clean(b.bar, 120), role = clean(b.role, 80), contact = clean(isEnq ? b.contact : b.email, 120), nm = clean(b.name, 80);
    if (isEnq ? (bar.length < 2 || role.length < 2 || contact.length < 5) : (nm.length < 2 || !/^\S+@\S+\.\S+$/.test(contact))) return out(400, { error: "missing" });
    const ipE = (context && context.ip) || req.headers.get("x-nf-client-connection-ip") || "?", tE = Date.now();
    const mineE = (recent.get(ipE) || []).filter(x => tE - x < 10 * 60e3);
    if (mineE.length >= 5) return out(429, { error: "slow-down" });
    recent.set(ipE, [...mineE, tE]);
    const cells = (isEnq ? [
      { column: COL.name, value: bar }, { column: COL.type, value: "Pilot enquiry" }, { column: COL.bar, value: bar }, { column: COL.role, value: role }, { column: COL.contact, value: contact }
    ].concat(clean(b.heard, 200) ? [{ column: COL.heard, value: clean(b.heard, 200) }] : [], clean(b.ref, 80) ? [{ column: COL.ref, value: clean(b.ref, 80) }] : []) : [
      { column: COL.name, value: nm }, { column: COL.type, value: "LITE waitlist" }, { column: COL.contact, value: contact }
    ]).concat([{ column: COL.received, value: now }], site);
    const rE = await fetch(`https://coda.io/apis/v1/docs/${DOC}/tables/${TABLE}/rows`, {
      method: "POST", headers: { Authorization: `Bearer ${process.env.CODA_API_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ rows: [{ cells }] }) });
    if (!rE.ok) { console.error("coda", rE.status, await rE.text().catch(() => "")); return out(502, { error: "coda" }); }
    return out(200, { ok: true });
  }

  const isFb = b.kind === "feedback";
  const name = clean(b.name, 80);
  if (!isFb && name.length < 2) return out(400, { error: "name" });
  const feedback = isFb ? clean(b.feedback, 3000) : "";
  if (isFb && feedback.length < 2) return out(400, { error: "empty" });
  const translation = !!b.translation, onboarding = !!b.onboarding, support = !!b.support;
  const languages = (Array.isArray(b.languages) ? b.languages : []).slice(0, 12).map(x => clean(x, 40)).filter(Boolean);
  const contact = clean(b.contact, 120), note = clean(b.note, 1000);
  if (!isFb && !translation && !onboarding && !support && !note) return out(400, { error: "empty" });

  const ip = (context && context.ip) || req.headers.get("x-nf-client-connection-ip") || "?", t = Date.now();
  const mine = (recent.get(ip) || []).filter(x => t - x < 10 * 60e3);
  if (mine.length >= 5) return out(429, { error: "slow-down" });
  recent.set(ip, [...mine, t]);

  const cells = isFb ? [
    { column: COL.name, value: name || "(no name)" }, { column: COL.received, value: new Date().toISOString() },
    { column: COL.type, value: "Feedback" }, { column: COL.feedback, value: feedback }
  ].concat(["App", "Website"].includes(b.topic) ? [{ column: COL.topic, value: b.topic }] : [],
           clean(b.page, 40) ? [{ column: COL.page, value: clean(b.page, 40) }] : [],
           clean(b.contact, 120) ? [{ column: COL.contact, value: clean(b.contact, 120) }] : []) : [
    { column: COL.name, value: name }, { column: COL.received, value: new Date().toISOString() }, { column: COL.type, value: "Interest" },
    { column: COL.translation, value: translation }, { column: COL.onboarding, value: onboarding }, { column: COL.support, value: support }
  ];
  if (!isFb && translation && languages.length) cells.push({ column: COL.languages, value: languages.join(", ") });
  if (!isFb && contact) cells.push({ column: COL.contact, value: contact });
  if (!isFb && note) cells.push({ column: COL.note, value: note });
  cells.push(...site);

  const r = await fetch(`https://coda.io/apis/v1/docs/${DOC}/tables/${TABLE}/rows`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.CODA_API_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ rows: [{ cells }] })
  });
  if (!r.ok) { console.error("coda", r.status, await r.text().catch(() => "")); return out(502, { error: "coda" }); }
  return out(200, { ok: true });
};
