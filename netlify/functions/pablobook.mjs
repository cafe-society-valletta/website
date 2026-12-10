/* =========================================================
   /.netlify/functions/pablobook — saves Pablo's moodboard + shop toolkit on /pablo (Chef, Dec 2026). Same pattern as stylebook.mjs.

   Header x-sb-key = key the page derives from the password (never in this repo; only its SHA-256 is).
   The page's PBKDF2 salt is fixed (project files pablo_moodboard/salt.txt), so EXPECT stays the same across rebuilds;
   build.js prints it if the salt or password ever changes.
   GET  → { state } (last saved look, ticks, tracker, captions, liked/disliked references, or null)
   POST { state } → saves to Netlify Blobs (store "stylebook", key "pablo"), then copies it to Coda
        "Society Nightly Reports" → Bartender Channel Worksheet (row Name = "Pablo", upserted) so Chef and Claude can read
        his style. Coda is best-effort: the save still succeeds if Coda fails. Uses Netlify env CODA_API_TOKEN.
   ========================================================= */
import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";

const EXPECT = "b99921708c562a4963721c4288724e536718133c5c0f918c8a6c15d6cb530340";
const WHO = "Pablo", BLOB = "pablo";
const DOC = "knXFjeUQG_", TABLE = "grid-RJHlxB4izi";   // Society Nightly Reports → Bartender Channel Worksheet
const COL = { name: "c-tKOBo8DOqA", updated: "c-WHOLNBr8_e", status: "c-nqViggOSV-", videos: "c-sWcCXcFCXM", answers: "c-SZ-BIRLm03" };
const H = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
const out = (status, body) => new Response(JSON.stringify(body), { status, headers: H });

const ok = key => {
  if (typeof key !== "string" || key.length > 200) return false;
  const h = crypto.createHash("sha256").update(key).digest();
  return crypto.timingSafeEqual(h, Buffer.from(EXPECT, "hex"));
};

export default async (req) => {
  if (!ok(req.headers.get("x-sb-key"))) return out(401, { error: "auth" });
  const store = getStore({ name: "stylebook", consistency: "strong" });

  const u = new URL(req.url), f = u.searchParams.get("f");
  if (f !== null) {
    const p = u.searchParams.get("p") || "0";
    if (!/^[a-z0-9]{8,24}$/.test(f)) return out(400, { error: "id" });
    if (req.method === "DELETE") {
      const n = Math.min(80, Math.max(0, +u.searchParams.get("n") || 0));
      for (let i = 0; i < n; i++) await store.delete(`pablo-f/${f}/${i}`);
      await store.delete(`pablo-f/${f}/t`);
      return out(200, { ok: true });
    }
    if (!/^(t|\d{1,2})$/.test(p)) return out(400, { error: "part" });
    const key = `pablo-f/${f}/${p}`;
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

  if (req.method === "GET") return out(200, { state: (await store.get(BLOB, { type: "json" })) || null });
  if (req.method !== "POST") return out(405, { error: "method" });

  const text = await req.text();
  if (text.length > 900_000) return out(413, { error: "too-big" });
  let b; try { b = JSON.parse(text); } catch { return out(400, { error: "bad-json" }); }
  const s = b && b.state;
  if (!s || typeof s !== "object" || Array.isArray(s)) return out(400, { error: "no-state" });
  s.serverSavedAt = new Date().toISOString();
  await store.setJSON(BLOB, s);

  if (process.env.CODA_API_TOKEN) {
    const refs = Array.isArray(s.board) ? s.board.length : 0;
    const ready = s.ws && typeof s.ws === "object" ? Object.values(s.ws).filter(x => x && x.ready).length : 0;
    const cells = [
      { column: COL.name, value: WHO }, { column: COL.updated, value: s.serverSavedAt },
      { column: COL.status, value: (s.wsSentAt ? `Ready sent (${ready})` : ready ? `In progress (${ready} ready)` : "In progress") }, { column: COL.videos, value: refs },
      { column: COL.answers, value: JSON.stringify(s) }
    ];
    try {
      const r = await fetch(`https://coda.io/apis/v1/docs/${DOC}/tables/${TABLE}/rows`, {
        method: "POST", headers: { Authorization: `Bearer ${process.env.CODA_API_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({ rows: [{ cells }], keyColumns: [COL.name] }) });
      if (!r.ok) console.error("coda", r.status, await r.text().catch(() => ""));
    } catch (e) { console.error("coda", e); }
  }
  return out(200, { ok: true, savedAt: s.serverSavedAt });
};
