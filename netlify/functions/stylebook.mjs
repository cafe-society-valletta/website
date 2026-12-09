/* =========================================================
   /.netlify/functions/stylebook — saves the private style worksheet on /stevan (Chef, Dec 2026).

   Header x-sb-key = key the page derives from the password (never in this repo; only its SHA-256 is).
   GET  → { state } (last saved answers, or null)
   POST { state } → saves to Netlify Blobs (store "stylebook", key "stevan"), then copies the answers to Coda
        "Society Nightly Reports" → Bartender Channel Worksheet (one row per person, upserted on Name) so Claude can
        read them to train the editing engine. Coda is best-effort: the save still succeeds if Coda fails.
   Uses Netlify env CODA_API_TOKEN (same as interest.mjs / comment.mjs).
   ========================================================= */
import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";

const EXPECT = "4cda70a8da5108da3089b7a50d40c14bc5edacf1ccfe891f19e2a19fd58da703";
const WHO = "Stevan", BLOB = "specbook";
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
    const vids = Array.isArray(s.videos) ? s.videos.filter(v => v && (v.title || v.link)).length : 0;
    const cells = [
      { column: COL.name, value: WHO }, { column: COL.updated, value: s.serverSavedAt },
      { column: COL.status, value: s.submittedAt ? "Submitted" : "In progress" }, { column: COL.videos, value: vids },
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
