/* =========================================================
   /.netlify/functions/staffsurvey — answers from /staffsurvey, the staff glossary + info pages survey (Chef, 11 Dec 2026).
   Same key pattern as pablobook.mjs: header x-sb-key = key the page derives from the password (never in this repo; only
   its SHA-256 is). The page's PBKDF2 salt is fixed (project files staff_survey/salt.txt), so EXPECT stays across rebuilds.
   POST { id, me, g, p, extra } → Netlify Blobs store "staffsurvey" key "r/<id>" (sending again replaces it), then copies it
   to Coda "Society Nightly Reports" → Staff Glossary & Info Survey (row keyed on Response = id). Coda is best-effort.
   Uses Netlify env CODA_API_TOKEN. There is no GET: answers are read in Coda.
   ========================================================= */
import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";

const EXPECT = "9b153c191eca3eb4c1dfe38d456533eba036fc92d95abd12bcce4483d5fac1b7";
const DOC = "knXFjeUQG_", TABLE = "grid-7fKSK7lOrY";
const COL = { id: "c-nv_oiJcKBj", name: "c-7RiBJxwsWr", role: "c-0eBhgXsSyH", venue: "c-AjKhNDdx42", updated: "c-6FDcj7d-rb",
  g: "c-nLXoRnXQyY", p: "c-pVza-2OUTI", terms: "c-qomttZyOfS", answers: "c-yzxMGRW5T5" };
const H = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
const out = (status, body) => new Response(JSON.stringify(body), { status, headers: H });
const ok = key => {
  if (typeof key !== "string" || key.length > 200) return false;
  return crypto.timingSafeEqual(crypto.createHash("sha256").update(key).digest(), Buffer.from(EXPECT, "hex"));
};
const str = (v, n) => (typeof v === "string" ? v : "").slice(0, n);

export default async (req) => {
  if (req.method !== "POST") return out(405, { error: "method" });
  if (!ok(req.headers.get("x-sb-key"))) return out(401, { error: "auth" });
  const text = await req.text();
  if (text.length > 400_000) return out(413, { error: "too-big" });
  let b; try { b = JSON.parse(text); } catch { return out(400, { error: "bad-json" }); }
  if (!b || typeof b !== "object" || !/^[a-z0-9]{8,24}$/.test(b.id || "")) return out(400, { error: "id" });
  const obj = v => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const me = obj(b.me), g = obj(b.g), p = obj(b.p), extra = obj(b.extra);
  const s = { id: b.id, me: { name: str(me.name, 60), role: str(me.role, 30), venue: str(b.venue || me.venue, 30), anon: !!me.anon }, g, p,
    extra: { terms: Array.isArray(extra.terms) ? extra.terms.slice(0, 100) : [], other: str(extra.other, 5000) },
    receivedAt: new Date().toISOString() };
  await getStore({ name: "staffsurvey", consistency: "strong" }).setJSON(`r/${s.id}`, s);

  if (process.env.CODA_API_TOKEN) {
    const cells = [
      { column: COL.id, value: s.id }, { column: COL.name, value: s.me.anon ? "(no name)" : s.me.name || "(no name)" },
      { column: COL.role, value: s.me.role }, { column: COL.venue, value: s.me.venue }, { column: COL.updated, value: s.receivedAt },
      { column: COL.g, value: Object.keys(g).length }, { column: COL.p, value: Object.values(p).reduce((n, x) => n + (x && typeof x === "object" ? Object.keys(x).length : 0), 0) }, { column: COL.terms, value: s.extra.terms.length },
      { column: COL.answers, value: JSON.stringify(s) }];
    try {
      const r = await fetch(`https://coda.io/apis/v1/docs/${DOC}/tables/${TABLE}/rows`, {
        method: "POST", headers: { Authorization: `Bearer ${process.env.CODA_API_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({ rows: [{ cells }], keyColumns: [COL.id] }) });
      if (!r.ok) console.error("coda", r.status, await r.text().catch(() => ""));
    } catch (e) { console.error("coda", e); }
  }
  return out(200, { ok: true, receivedAt: s.receivedAt });
};
