/* =========================================================
   /.netlify/functions/staffsurvey — answers from /staffsurvey, the staff glossary + info pages survey (Chef, 11 Dec 2026).
   Same key pattern as pablobook.mjs: header x-sb-key = key the page derives from the password (never in this repo; only
   its SHA-256 is). The page's PBKDF2 salt is fixed (project files staff_survey/salt.txt), so EXPECT stays across rebuilds.
   v2 (11 Dec): POST { id, me, g, p, extra }. v3 (Chef, 13 Dec): the worksheet rebuilt from the Floor Staff Training & SOPs:
   POST { v:3, id, me, xp, stats, changes, places, other, sheet } (positions' steps, glossary, house knowledge, places).
   Either way → Netlify Blobs store "staffsurvey" key "r/<id>" (sending again replaces it), then copies it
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
  if (!ok(req.headers.get("x-sb-key"))) return out(401, { error: "auth" });
  // photos / GIFs / videos staff attach to a step, code or place (v3, Chef 13 Dec): ?f=<file id>&p=<part>, parts of <= 4 MB
  // (the page splits big videos), stored as "f/<id>/<part>" in the same store. GET returns one part; the page joins them.
  const u = new URL(req.url), f = u.searchParams.get("f");
  if (f !== null) {
    const pt = u.searchParams.get("p") || "0";
    if (!/^[a-z0-9]{8,24}$/.test(f) || !/^\d{1,2}$/.test(pt)) return out(400, { error: "id" });
    const store = getStore({ name: "staffsurvey", consistency: "strong" }), key = `f/${f}/${pt}`;
    if (req.method === "GET") {
      const r = await store.getWithMetadata(key, { type: "arrayBuffer" });
      if (!r || !r.data) return out(404, { error: "none" });
      return new Response(r.data, { status: 200, headers: { "Content-Type": (r.metadata && r.metadata.type) || "application/octet-stream", "Cache-Control": "private, max-age=31536000, immutable" } });
    }
    if (req.method !== "POST") return out(405, { error: "method" });
    const buf = await req.arrayBuffer();
    if (!buf.byteLength || buf.byteLength > 4.5 * 1024 * 1024) return out(413, { error: "size" });
    const type = (req.headers.get("content-type") || "").slice(0, 80);
    await store.set(key, buf, { metadata: { type: /^(image|video)\/[\w.+-]+$/.test(type) ? type : "application/octet-stream" } });
    return out(200, { ok: true });
  }
  if (req.method !== "POST") return out(405, { error: "method" });
  const text = await req.text();
  if (text.length > 400_000) return out(413, { error: "too-big" });
  let b; try { b = JSON.parse(text); } catch { return out(400, { error: "bad-json" }); }
  if (!b || typeof b !== "object" || !/^[a-z0-9]{8,24}$/.test(b.id || "")) return out(400, { error: "id" });
  const obj = v => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const me = obj(b.me), g = obj(b.g), p = obj(b.p), extra = obj(b.extra);
  if (b.v === 3) return v3(b, me);
  const s = { id: b.id, me: { name: str(me.name, 60), role: str(me.role, 30), venue: str(b.venue || me.venue, 30), anon: !!me.anon }, g, p,
    extra: { terms: Array.isArray(extra.terms) ? extra.terms.slice(0, 100) : [], other: str(extra.other, 5000) },
    receivedAt: new Date().toISOString() };
  await getStore({ name: "staffsurvey", consistency: "strong" }).setJSON(`r/${s.id}`, s);
  await coda(s, Object.keys(g).length, Object.values(p).reduce((n, x) => n + (x && typeof x === "object" ? Object.keys(x).length : 0), 0), s.extra.terms.length);
  return out(200, { ok: true, receivedAt: s.receivedAt });
};

// v3: Coda "Glossary" = glossary changes, "Info points" = position steps + house knowledge changes, "New terms" = places added.
async function v3(b, me) {
  const obj = v => (v && typeof v === "object" && !Array.isArray(v) ? v : {}), st = obj(b.stats), n = v => (Number.isFinite(v) ? v : 0);
  if (!str(me.name, 60).trim()) return out(400, { error: "name" });   // name required (Chef, 13 Dec)
  const s = { v: 3, id: b.id, me: { name: str(me.name, 60), role: str(me.role, 30), venue: str(b.venue, 30), anon: !!me.anon },
    xp: n(b.xp), stats: { steps: n(st.steps), gloss: n(st.gloss), info: n(st.info), places: n(st.places) },
    changes: Array.isArray(b.changes) ? b.changes.slice(0, 2000) : [], places: Array.isArray(b.places) ? b.places.slice(0, 300) : [],
    other: str(b.other, 20000), ask: { trainUp: str(obj(b.ask).trainUp, 20000), advice: str(obj(b.ask).advice, 20000) }, sheet: obj(b.sheet), receivedAt: new Date().toISOString() };
  await getStore({ name: "staffsurvey", consistency: "strong" }).setJSON(`r/${s.id}`, s);
  await coda(s, s.stats.gloss, s.stats.steps + s.stats.info, s.stats.places);
  return out(200, { ok: true, receivedAt: s.receivedAt });
}

async function coda(s, gN, pN, tN) {
  if (process.env.CODA_API_TOKEN) {
    const cells = [
      { column: COL.id, value: s.id }, { column: COL.name, value: s.me.anon ? "(no name)" : s.me.name || "(no name)" },
      { column: COL.role, value: s.me.role }, { column: COL.venue, value: s.me.venue }, { column: COL.updated, value: s.receivedAt },
      { column: COL.g, value: gN }, { column: COL.p, value: pN }, { column: COL.terms, value: tN },
      { column: COL.answers, value: JSON.stringify(s) }];
    try {
      const r = await fetch(`https://coda.io/apis/v1/docs/${DOC}/tables/${TABLE}/rows`, {
        method: "POST", headers: { Authorization: `Bearer ${process.env.CODA_API_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({ rows: [{ cells }], keyColumns: [COL.id] }) });
      if (!r.ok) console.error("coda", r.status, await r.text().catch(() => ""));
    } catch (e) { console.error("coda", e); }
  }
}
