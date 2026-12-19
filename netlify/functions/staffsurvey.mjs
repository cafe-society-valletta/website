/* =========================================================
   /.netlify/functions/staffsurvey — answers from /staffsurvey, the staff glossary + info pages survey (Chef, 11 Dec 2026).
   Same key pattern as pablobook.mjs: header x-sb-key = key the page derives from the password (never in this repo; only
   its SHA-256 is). The page's PBKDF2 salt is fixed (project files staff_survey/salt.txt), so EXPECT stays across rebuilds.
   v2 (11 Dec): POST { id, me, g, p, extra }. v3 (Chef, 13 Dec): the worksheet rebuilt from the Floor Staff Training & SOPs:
   POST { v:3, id, me, xp, stats, changes, places, other, sheet } (positions' steps, glossary, house knowledge, places).
   Either way → Netlify Blobs store "staffsurvey" key "r/<id>" (sending again replaces it), then copies it
   to Coda "Society Nightly Reports" → Staff Glossary & Info Survey (row keyed on Response = id). Coda is best-effort.
   Uses Netlify env CODA_API_TOKEN. Answers are read in Coda.
   19 Dec (Chef): POST also takes cocktails:[{cocktail, menu, complete, answers:[{k, q, a, image}]}] (Part 6) → Coda "Staff Cocktail
   Survey", one row per answer, keyed <id>:<cocktail>:<k>; an answer cleared since the last send is blanked. Meme images get a public
   ?m=<file id> link (unguessable id, only files sent as a cocktail image) so Coda can show them.
   GET ?u=1 (key needed) → the updated wording from Coda "Staff Survey Wording" (this repo is public, so no wording here).
   GET ?check=1 → counts only, no content: is the wording readable and is the cocktail table there.
   ========================================================= */
import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";

const EXPECT = "9b153c191eca3eb4c1dfe38d456533eba036fc92d95abd12bcce4483d5fac1b7";
const DOC = "knXFjeUQG_", TABLE = "grid-7fKSK7lOrY";
const COL = { id: "c-nv_oiJcKBj", name: "c-7RiBJxwsWr", role: "c-0eBhgXsSyH", venue: "c-AjKhNDdx42", updated: "c-6FDcj7d-rb",
  g: "c-nLXoRnXQyY", p: "c-pVza-2OUTI", terms: "c-qomttZyOfS", answers: "c-yzxMGRW5T5" };
const CT = "grid--ZDBNRWcjA", CC = { key: "c-KbmNEmJ3y8", name: "c-X44Mt3ijxp", cocktail: "c-_hTq_FcmkN", menu: "c-DJ7Y7qB-5Z", q: "c-gVqjXR4ZVb", a: "c-Oal3MXUTQ0", img: "c-rsd0Wq0CaR", sent: "c-_iwsEs6M9d" };
const WT = "grid-xfzEJrQ8Qp", WC = { id: "c-4139BV7zAl", t: "c-k1T9E5mzv5" };
const IMG = /^image\/(jpeg|png|gif|webp|avif|heic|heif)$/, FID = /^[a-z0-9]{8,24}$/;
const coda = (path, init = {}) => fetch(`https://coda.io/apis/v1/docs/${DOC}/tables/${path}`, { ...init, headers: { Authorization: `Bearer ${process.env.CODA_API_TOKEN}`, "Content-Type": "application/json" } });
const blobs = () => getStore({ name: "staffsurvey", consistency: "strong" });
const H = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
const out = (status, body) => new Response(JSON.stringify(body), { status, headers: H });
const ok = key => {
  if (typeof key !== "string" || key.length > 200) return false;
  return crypto.timingSafeEqual(crypto.createHash("sha256").update(key).digest(), Buffer.from(EXPECT, "hex"));
};
const str = (v, n) => (typeof v === "string" ? v : "").slice(0, n);

// the updated wording: from Coda at most once a minute, with the last good copy as the fallback
async function wording() {
  const store = blobs(), last = await store.get("wording", { type: "json" });
  if (last && Date.now() - last.at < 60_000) return last;
  try {
    const r = await coda(`${WT}/rows?limit=200&valueFormat=simple`); if (!r.ok) throw new Error(`rows ${r.status}`);
    const t = {}; for (const { values: v } of (await r.json()).items) if (v[WC.id] && v[WC.t]) t[String(v[WC.id]).trim()] = String(v[WC.t]);
    if (!Object.keys(t).length) throw new Error("no rows");
    const c = await coda(`${CT}/columns?limit=50`), ids = c.ok ? (await c.json()).items.map(x => x.id) : [];
    const now = { at: Date.now(), t, cocktails: Object.values(CC).every(id => ids.includes(id)) };
    await store.setJSON("wording", now); return now;
  } catch (e) { console.error("wording", e); return last; }
}

export default async (req) => {
  const url = new URL(req.url);
  if (req.method === "GET" && url.searchParams.has("check")) { const w = await wording(); return out(200, { wording: w ? Object.keys(w.t).length : 0, cocktails: !!(w && w.cocktails) }); }
  if (req.method === "GET" && url.searchParams.has("m")) {
    const m = url.searchParams.get("m"); if (!FID.test(m) || !(await blobs().get(`pub/${m}`))) return out(404, { error: "none" });
    const r = await blobs().getWithMetadata(`f/${m}/0`, { type: "arrayBuffer" }), type = r && r.metadata && r.metadata.type;
    if (!r || !r.data || !IMG.test(type || "")) return out(404, { error: "none" });
    return new Response(r.data, { status: 200, headers: { "Content-Type": type, "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex", "Cache-Control": "public, max-age=86400" } });
  }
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
  if (req.method === "GET" && u.searchParams.has("u")) { const w = await wording(); return w ? out(200, { t: w.t }) : out(503, { error: "wording" }); }
  if (req.method !== "POST") return out(405, { error: "method" });
  const text = await req.text();
  if (text.length > 1_500_000) return out(413, { error: "too-big" });
  let b; try { b = JSON.parse(text); } catch { return out(400, { error: "bad-json" }); }
  if (!b || typeof b !== "object" || !/^[a-z0-9]{8,24}$/.test(b.id || "")) return out(400, { error: "id" });
  const obj = v => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const me = obj(b.me), g = obj(b.g), p = obj(b.p), extra = obj(b.extra);
  if (b.v === 3) return v3(b, me);
  const s = { id: b.id, me: { name: str(me.name, 60), role: str(me.role, 30), venue: str(b.venue || me.venue, 30), anon: !!me.anon }, g, p,
    extra: { terms: Array.isArray(extra.terms) ? extra.terms.slice(0, 100) : [], other: str(extra.other, 5000) },
    receivedAt: new Date().toISOString() };
  await getStore({ name: "staffsurvey", consistency: "strong" }).setJSON(`r/${s.id}`, s);
  await codaSurvey(s, Object.keys(g).length, Object.values(p).reduce((n, x) => n + (x && typeof x === "object" ? Object.keys(x).length : 0), 0), s.extra.terms.length);
  return out(200, { ok: true, receivedAt: s.receivedAt });
};

// v3: Coda "Glossary" = glossary changes, "Info points" = position steps + house knowledge changes, "New terms" = places added.
async function v3(b, me) {
  const obj = v => (v && typeof v === "object" && !Array.isArray(v) ? v : {}), st = obj(b.stats), n = v => (Number.isFinite(v) ? v : 0);
  if (!str(me.name, 60).trim()) return out(400, { error: "name" });   // name required (Chef, 13 Dec)
  const s = { v: 3, id: b.id, me: { name: str(me.name, 60), role: str(me.role, 30), venue: str(b.venue, 30), anon: !!me.anon },
    xp: n(b.xp), stats: { steps: n(st.steps), gloss: n(st.gloss), info: n(st.info), places: n(st.places) },
    changes: Array.isArray(b.changes) ? b.changes.slice(0, 2000) : [], places: Array.isArray(b.places) ? b.places.slice(0, 300) : [],
    other: str(b.other, 20000), ask: { trainUp: str(obj(b.ask).trainUp, 20000), advice: str(obj(b.ask).advice, 20000) }, sheet: obj(b.sheet), cocktails: cocktails(b.cocktails), receivedAt: new Date().toISOString() };
  const before = await blobs().get(`r/${s.id}`, { type: "json" });
  await blobs().setJSON(`r/${s.id}`, s);
  await codaSurvey(s, s.stats.gloss, s.stats.steps + s.stats.info, s.stats.places);
  await codaCocktails(s, (before && before.cocktails) || []);
  return out(200, { ok: true, receivedAt: s.receivedAt });
}

async function codaSurvey(s, gN, pN, tN) {
  if (process.env.CODA_API_TOKEN) {
    const cells = [
      { column: COL.id, value: s.id }, { column: COL.name, value: s.me.anon ? "(no name)" : s.me.name || "(no name)" },
      { column: COL.role, value: s.me.role }, { column: COL.venue, value: s.me.venue }, { column: COL.updated, value: s.receivedAt },
      { column: COL.g, value: gN }, { column: COL.p, value: pN }, { column: COL.terms, value: tN },
      { column: COL.answers, value: JSON.stringify({ ...s, cocktails: undefined }) }];
    try {
      const r = await fetch(`https://coda.io/apis/v1/docs/${DOC}/tables/${TABLE}/rows`, {
        method: "POST", headers: { Authorization: `Bearer ${process.env.CODA_API_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({ rows: [{ cells }], keyColumns: [COL.id] }) });
      if (!r.ok) console.error("coda", r.status, await r.text().catch(() => ""));
    } catch (e) { console.error("coda", e); }
  }
}

// Part 6, the staff cocktail survey
function cocktails(list) {
  return (Array.isArray(list) ? list : []).slice(0, 80).map(c => ({ cocktail: str(c && c.cocktail, 80), menu: c && c.menu === "Classic" ? "Classic" : "Signature", complete: !!(c && c.complete),
    answers: (Array.isArray(c && c.answers) ? c.answers : []).slice(0, 60).map(x => ({ k: str(x && x.k, 20), q: str(x && x.q, 300), a: str(x && x.a, 2000),
      ...(x && x.image && FID.test(x.image.f || "") ? { image: { f: x.image.f, n: x.image.n === 1 ? 1 : 2 } } : {}) })).filter(x => x.k && (x.a.trim() || x.image)) })).filter(c => c.cocktail && c.answers.length);
}
async function codaCocktails(s, before) {
  if (!process.env.CODA_API_TOKEN) return;
  const rows = new Map(), add = (c, x, a, img) => { const key = `${s.id}:${c.cocktail}:${x.k}`; rows.set(key, { cells: [{ column: CC.key, value: key }, { column: CC.name, value: s.me.name }, { column: CC.cocktail, value: c.cocktail },
    { column: CC.menu, value: c.menu }, { column: CC.q, value: x.q }, { column: CC.a, value: a }, { column: CC.img, value: img }, { column: CC.sent, value: s.receivedAt }] }); };
  for (const c of before) for (const x of c.answers) add(c, x, "", "");
  for (const c of s.cocktails) for (const x of c.answers) {
    let img = ""; if (x.image && x.image.n === 1) { await blobs().set(`pub/${x.image.f}`, "1"); img = `https://cafesocietyvalletta.com/.netlify/functions/staffsurvey?m=${x.image.f}`; }
    add(c, x, x.a, img);
  }
  const all = [...rows.values()];
  for (let i = 0; i < all.length; i += 300) try {
    const r = await coda(`${CT}/rows`, { method: "POST", body: JSON.stringify({ rows: all.slice(i, i + 300), keyColumns: [CC.key] }) });
    if (!r.ok) console.error("coda cocktails", r.status, await r.text().catch(() => ""));
  } catch (e) { console.error("coda cocktails", e); }
}
