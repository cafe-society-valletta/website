/* =========================================================
   /.netlify/functions/shop — The Society Collection ↔ Shopify (headless).

   Shopify (thesocietycollection.myshopify.com) keeps the products, stock, payments and checkout; the site
   draws everything itself (assets/js/shop.js). This function talks to Shopify's Storefront API so the
   browser never needs the token.

   Netlify env (set by Chef — never in the repo):
     SHOPIFY_STOREFRONT_TOKEN   public Storefront access token from Shopify's "Headless" sales channel
     SHOPIFY_STORE_DOMAIN       thesocietycollection.myshopify.com

   GET                → { products:[{ handle, cat, title, price, images[], sizes[], soldOutSizes[], available,
                          stock, desc, variants:[{ id, size, available, stock }] }] }
                        cat = the site category its Shopify collection maps to (apparel / artwork / terroir / kits / retail)
   POST { lines:[{ variant, qty }] }  → { checkoutUrl }   (a fresh Shopify cart; the browser goes straight to checkout)
   503 { error:"not-configured" } until the env vars are set — the site then keeps its placeholder products.
   ========================================================= */
const VERSION = "2026-04";
const H = { "Content-Type": "application/json; charset=utf-8" };
const out = (status, body, cache = "no-store") => new Response(JSON.stringify(body), { status, headers: { ...H, "Cache-Control": cache } });

// Shopify collection → site category (matched on the collection's handle or title)
const CATS = [
  ["apparel", /apparel|clothing|merch/],
  ["artwork", /art|print|poster/],
  ["terroir", /terroir/],
  ["kits",    /kit/],
  ["retail",  /retail|bottle|spirit|product/]
];
const catOf = cols => {
  for (const c of cols) { const s = (c.handle + " " + c.title).toLowerCase(); for (const [id, re] of CATS) if (re.test(s)) return id; }
  return null;
};

// The Headless channel gives a PUBLIC and a PRIVATE token; each needs its own header. Try public first, then
// private on a 401, and remember which one worked.
let privateMode = false;
async function gql(query, variables) {
  const domain = process.env.SHOPIFY_STORE_DOMAIN || "", token = (process.env.SHOPIFY_STOREFRONT_TOKEN || "").trim();
  if (!domain || !token) return { notConfigured: true };
  const url = `https://${domain.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "")}/api/${VERSION}/graphql.json`;
  const call = priv => fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", [priv ? "Shopify-Storefront-Private-Token" : "X-Shopify-Storefront-Access-Token"]: token },
    body: JSON.stringify({ query, variables })
  });
  let r = await call(privateMode);
  if (r.status === 401 || r.status === 403) { const alt = await call(!privateMode); if (alt.ok) { privateMode = !privateMode; r = alt; } }
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.errors) return { error: (j.errors && j.errors[0] && j.errors[0].message) || "shopify-" + r.status };
  return { data: j.data };
}

const PRODUCTS = (withStock) => `query Products($cursor: String) {
  products(first: 100, after: $cursor, sortKey: TITLE) {
    pageInfo { hasNextPage endCursor }
    nodes {
      handle title description descriptionHtml availableForSale
      ${withStock ? "totalInventory" : ""}
      collections(first: 5) { nodes { handle title } }
      priceRange { minVariantPrice { amount } }
      images(first: 12) { nodes { url(transform: { maxWidth: 1600 }) altText } }
      options { name values }
      variants(first: 50) { nodes { id availableForSale ${withStock ? "quantityAvailable" : ""} selectedOptions { name value } price { amount } image { url(transform: { maxWidth: 1600 }) } } }
    }
  }
}`;

// Shopify's description, kept as written (paragraphs, lists, bold/italic) but stripped of every other tag and
// attribute. A short line on its own (e.g. "Features", "Size") becomes a small heading.
const KEEP = ["p", "br", "ul", "ol", "li", "strong", "b", "em", "i", "h3", "h4", "h5", "h6"];
function cleanHtml(html) {
  let s = String(html).replace(/<(script|style|iframe)[\s\S]*?<\/\1>/gi, "");
  s = s.replace(/<(\/?)h[12](\s[^>]*)?>/gi, "<$1h4>");
  s = s.replace(/<\/?([a-z0-9]+)[^>]*>/gi, (m, t) => {
    t = t.toLowerCase();
    if (t === "a") {                                        // links: http(s) only, opened in a new tab
      if (m[1] === "/") return "</a>";
      const h = (m.match(/href\s*=\s*"([^"]*)"/i) || m.match(/href\s*=\s*'([^']*)'/i) || [])[1] || "";
      return /^https?:\/\//i.test(h) ? `<a href="${h.replace(/"/g, "&quot;")}" target="_blank" rel="noopener">` : "<a>";
    }
    if (!KEEP.includes(t)) return "";
    if (t === "br") return "<br>";
    return m[1] === "/" ? `</${t}>` : `<${t}>`;
  });
  s = s.replace(/&nbsp;/g, " ").replace(/<p>\s*(<br>\s*)*<\/p>/g, "");
  const plain = x => x.replace(/<[^>]+>/g, "").trim();
  s = s.replace(/<p>([\s\S]*?)<\/p>/g, (m, inner) => {
    const t = plain(inner);
    if (t && t.length <= 28 && !/[.!?,:;]$/.test(t) && !/<br>|<a /.test(inner)) return `<p class="pd-label">${t}</p>`;
    const br = inner.match(/^\s*([^<]{1,28}?)\s*<br>([\s\S]*)$/);
    if (br && !/[.!?,]$/.test(br[1].trim())) return `<p><span class="pd-label">${br[1].trim()}</span>${br[2]}</p>`;
    return m;
  });
  return s.trim();
}

function shape(p) {
  const sizeOpt = (p.options || []).find(o => /size/i.test(o.name));
  const variants = p.variants.nodes.map(v => {
    const so = v.selectedOptions.find(o => /size/i.test(o.name));
    const opts = {}; v.selectedOptions.forEach(o => { if (o.value !== "Default Title") opts[o.name] = o.value; });
    return { id: v.id, size: so ? so.value : null, opts, available: v.availableForSale, image: v.image ? v.image.url : null,
             stock: typeof v.quantityAvailable === "number" ? v.quantityAvailable : undefined, price: Number(v.price.amount) };
  });
  const sizes = sizeOpt ? sizeOpt.values : [];
  const total = typeof p.totalInventory === "number" ? p.totalInventory : undefined;
  // every real option (Design, Colour, Size …) — the product view shows one row of buttons per option
  const options = (p.options || []).filter(o => !(o.values.length === 1 && o.values[0] === "Default Title")).map(o => ({ name: o.name, values: o.values }));
  const images = p.images.nodes.map(i => i.url);
  variants.forEach(v => { if (v.image && !images.includes(v.image)) images.push(v.image); });
  return {
    handle: p.handle, title: p.title, desc: p.description || "", descHtml: cleanHtml(p.descriptionHtml || ""),
    cat: catOf(p.collections.nodes),
    price: Number(p.priceRange.minVariantPrice.amount),
    images, photos: Math.max(1, images.length), options,
    sizes, soldOutSizes: sizes.filter(s => !variants.some(v => v.size === s && v.available)),
    available: p.availableForSale, stock: !options.length && total > 0 ? total : undefined,
    variants
  };
}

export default async (req) => {
  if (req.method === "GET") {
    const all = [];
    let cursor = null, withStock = true;
    for (let page = 0; page < 5; page++) {
      let r = await gql(PRODUCTS(withStock), { cursor });
      if (r.error && withStock && /quantityAvailable|totalInventory|access/i.test(r.error)) {   // token without the inventory scope
        withStock = false; r = await gql(PRODUCTS(false), { cursor });
      }
      if (r.notConfigured) return out(503, { error: "not-configured" });
      if (r.error) return out(502, { error: r.error });
      all.push(...r.data.products.nodes);
      if (!r.data.products.pageInfo.hasNextPage) break;
      cursor = r.data.products.pageInfo.endCursor;
    }
    return out(200, { products: all.map(shape), stock: withStock }, "public, max-age=60");
  }
  if (req.method !== "POST") return out(405, { error: "method" });

  let b; try { b = await req.json(); } catch (e) { return out(400, { error: "json" }); }
  const lines = (Array.isArray(b.lines) ? b.lines : [])
    .filter(l => typeof l.variant === "string" && /^gid:\/\/shopify\/ProductVariant\/\d+$/.test(l.variant))
    .slice(0, 50).map(l => ({ merchandiseId: l.variant, quantity: Math.max(1, Math.min(20, l.qty | 0)) }));
  if (!lines.length) return out(400, { error: "empty" });
  const r = await gql(`mutation Cart($lines: [CartLineInput!]!) {
    cartCreate(input: { lines: $lines }) { cart { checkoutUrl } userErrors { field message } }
  }`, { lines });
  if (r.notConfigured) return out(503, { error: "not-configured" });
  if (r.error) return out(502, { error: r.error });
  const c = r.data.cartCreate;
  if (c.userErrors && c.userErrors.length) return out(409, { error: c.userErrors[0].message });
  return out(200, { checkoutUrl: c.cart.checkoutUrl });
};
