/* The Society Collection — categories open inline: the tapped category opens in place and a carousel strip of products (photo, name, price) runs out to the right
   edge of the screen. A product opens full screen: swipeable full-bleed photos, info below on
   phone / beside on desktop. Deep links: shop.html#apparel, shop.html#p/society-tee.
   Data: assets/js/shop-data.js (placeholders until Shopify is connected — Shopify will only do
   the bag/checkout and stock). */
(async () => {
  const list = document.querySelector(".shop-cats");
  if (!list || !window.SHOP_CATEGORIES) return;
  const CATS = window.SHOP_CATEGORIES;
  let PRODUCTS = window.SHOP_PRODUCTS || [];
  // BAG: live once the shop opens (SHOP_COMING_SOON false); shop.html?preview turns it on early for designing, with
  // a few demo stock states (sold out, a sold-out size, last few left) on the placeholder products
  const PREVIEW = /[?&]preview\b/.test(location.search);
  if (PREVIEW){
    window.SHOP_COMING_SOON = false;
    const demo = { "apparel-test-4":{ available:false }, "apparel-test-2":{ soldOutSizes:["XL"] }, "apparel-test-1":{ stock:2 } };
    PRODUCTS.forEach(p => Object.assign(p, demo[p.handle] || {}));
  }
  const BAG_ON = !window.SHOP_COMING_SOON;
  // live products from Shopify (netlify/functions/shop.mjs) — used in preview and once the shop is open; the
  // placeholders stay if Shopify isn't reachable/configured or has nothing in the five categories yet
  let LIVE = false;
  if (BAG_ON){
    try {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 4000);
      const r = await fetch("/.netlify/functions/shop", { signal: ctl.signal }); clearTimeout(t);
      const d = r.ok ? await r.json() : null;
      const got = d && Array.isArray(d.products) ? d.products.filter(p => p.cat && p.price > 0 && CATS.some(c => c.id === p.cat)) : [];
      if (got.length){ PRODUCTS = got; LIVE = true; }
    } catch (e) {}
    if (!LIVE && !PREVIEW) PRODUCTS = [];         // shop open but Shopify unreachable: never sell the placeholders
  }
  const soldOut = p => p.available === false;
  const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
  const euro = n => "€" + (Number.isInteger(n) ? n : n.toFixed(2));
  const ARROW = '<svg class="arr" width="18" height="12" viewBox="0 0 18 12" aria-hidden="true"><path d="M0 6H16M11 1L16 6L11 11" fill="none" stroke="#FFFFFF" stroke-width="1.6"/></svg>';
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ZOOM = 520, EASE = "cubic-bezier(.22,.8,.24,1)";

  // placeholder tile: a soft cyanotype-blue block with a faint label until real photos arrive
  function photo(p, i, big){
    const box = el("div", big ? "pd-ph" : "ph");
    const src = p.images && p.images[i];
    if (src){ const img = el("img"); img.src = src; img.alt = p.title + (i ? ` — photo ${i+1}` : ""); img.loading = "lazy"; box.appendChild(img); }
    else { box.classList.add("blank"); box.appendChild(el("span", null, big ? `${p.title} · photo ${i+1}` : "")); }
    if (window.SHOP_COMING_SOON) box.appendChild(el("b", "soon-band", "COMING SOON"));
    return box;
  }

  // ---- categories -------------------------------------------------------------
  list.innerHTML = "";
  const secs = {};
  CATS.forEach(c => {
    const sec = el("li", "cat"); sec.id = c.id;
    const row = el("button", "cat-row"); row.type = "button"; row.setAttribute("aria-expanded", "false");
    row.innerHTML = `<span>${c.title.replace(/&/g,"&amp;")}</span>${ARROW}`;
    const body = el("div", "cat-body"), inner = el("div", "cat-inner"), strip = el("div", "strip");
    PRODUCTS.filter(p => p.cat === c.id).forEach(p => {
      const a = el("a", "item"); a.href = `#p/${p.handle}`;
      a.appendChild(photo(p, 0));
      if (soldOut(p)){ a.classList.add("soldout"); a.querySelector(".ph").appendChild(el("b", "out-band", "SOLD OUT")); }
      a.appendChild(el("span", "name", p.title));
      a.appendChild(el("span", "price", euro(p.price)));
      strip.appendChild(a);
    });
    if (!strip.children.length) strip.appendChild(el("p", "soon", "Coming soon."));
    if (c.intro){                                   // optional write-up above the products (SHOP_CATEGORIES[].intro)
      const intro = el("div", "cat-intro"), I = c.intro;
      if (I.entry){                                 // laid out like a printed dictionary entry: run-in, hanging indent
        const E = I.entry, d = el("div", "dict");
        const main = el("p", "dict-main");
        const senses = (E.senses || []).map((s, i) => (E.senses.length > 1 || true ? `<b class="dict-num">${i + 1}</b> ` : "") + s).join(" ");
        main.innerHTML = `<b class="dict-word">${E.syll || E.word}</b> <span class="dict-ipa">${E.ipa}</span> <i class="dict-pos">${E.pos}</i> ${senses}`;
        d.appendChild(main);
        if (E.origin){ const o = el("p", "dict-origin"); o.innerHTML = `<span class="dict-label">Origin</span> ${E.origin}.`; d.appendChild(o); }
        intro.appendChild(d);
      }
      [].concat(I.body || (I.entry ? [] : I)).forEach(par => intro.appendChild(el("p", "intro-p", par)));
      inner.appendChild(intro);
    }
    inner.appendChild(strip); body.appendChild(inner);
    sec.append(row, body); list.appendChild(sec);
    row.addEventListener("click", () => setCat(sec.classList.contains("open") ? null : c.id, true));
    secs[c.id] = sec;
  });
  const order = CATS.map(c => secs[c.id]);

  // each product photo rests very slightly askew, like the gallery prints
  const tilt = () => ((Math.random() * 2 - 1) * 1.6).toFixed(2);
  list.querySelectorAll(".item .ph").forEach(ph => ph.style.setProperty("--r", tilt() + "deg"));
  // opening: the photos are tossed out from the category title — each spins out to a scattered spot,
  // then drops into its place in the row (askew); names/prices fade in behind them
  function scatter(strip, from){
    const ox0 = from.left + 24, oy0 = from.top + from.height / 2, sec = strip.closest(".cat");
    sec.classList.add("tossing");                              // let the prints fly outside the strip while they land
    let end = 0;
    [...strip.querySelectorAll(".item")].forEach((it, i) => {
      const ph = it.querySelector(".ph"), b = ph.getBoundingClientRect();
      if (b.left > innerWidth + 40) return;                    // off screen: just sits in place
      const rest = parseFloat(ph.style.getPropertyValue("--r")) || 0;
      const spin = (Math.random() * 2 - 1) * 22, ox = (Math.random() * 2 - 1) * 26, oy = (Math.random() * 2 - 1) * 22;
      const dx = ox0 - (b.left + b.width / 2), dy = oy0 - (b.top + b.height / 2);
      const delay = i * 55 + Math.random() * 30, dur = 520 + Math.random() * 140;
      end = Math.max(end, delay + dur);
      ph.animate([
        { transform:`translate(${dx}px, ${dy}px) scale(.18) rotate(${spin}deg)`, opacity:0, offset:0 },
        { opacity:1, offset:.2 },
        { transform:`translate(${ox}px, ${oy}px) scale(1.04) rotate(${-spin * .35}deg)`, offset:.62 },
        { transform:`rotate(${rest}deg)`, opacity:1, offset:1 }
      ], { duration: dur, delay, easing:"cubic-bezier(.25,.75,.35,1)", fill:"backwards" });
      it.querySelectorAll(".name, .price").forEach(tx => tx.animate([{ opacity:0 }, { opacity:1 }], { duration:300, delay: delay + 380, fill:"backwards" }));
    });
    clearTimeout(sec._toss); sec._toss = setTimeout(() => sec.classList.remove("tossing"), end + 30);
    // the dictionary entry arrives last: a beat after the products land it fades in and comes into focus
    const dict = sec.querySelector(".dict");
    // the body text starts right under the title; then the entry opens a space above it (sliding the text and
    // products down) while it fades in and sharpens into that space
    if (dict){
      // GPU-only (no layout per frame): the entry already holds its space; the text and products below are drawn
      // shifted up into it, then glide down while the entry fades and sharpens in
      const shift = dict.offsetHeight + (parseFloat(getComputedStyle(dict.parentNode).rowGap) || 0), at = end;
      const below = [...dict.parentNode.querySelectorAll(".intro-p")].concat(strip);
      const ease = "cubic-bezier(.25,.8,.3,1)";
      below.forEach(n => n.animate([{ transform:`translateY(${-shift}px)` }, { transform:"none" }],
        { duration:340, delay:at, easing:ease, fill:"backwards" }));
      dict.animate([{ opacity:0, filter:"blur(2px)" }, { opacity:1, filter:"blur(0)" }],
        { duration:260, delay:at + 70, easing:"ease-out", fill:"backwards" });
    }
  }
  let openCat = null;
  function setCat(id, user){
    if (id === openCat) return;
    // FLIP "zoom": the open/close changes the title's size + position and the thumbnails' size in one
    // step (no per-frame layout work), then each title and strip glides from where it was with a
    // GPU transform — smooth on phones. The section's height still opens via the grid-row transition.
    const moving = order.filter(s => s.id === id || s.id === openCat);
    const first = moving.map(s => {
      const span = s.querySelector(".cat-row span"), strip = s.querySelector(".strip"), item = strip.querySelector(".item");
      return { span, strip, item, sr: span.getBoundingClientRect(), tr: strip.getBoundingClientRect(), iw: item ? item.getBoundingClientRect().width : 0 };
    });
    order.forEach(s => { const on = s.id === id; s.classList.toggle("open", on); s.querySelector(".cat-row").setAttribute("aria-expanded", on); });
    if (user && !reduce) first.forEach(f => {
      const sr = f.span.getBoundingClientRect(), tr = f.strip.getBoundingClientRect();
      const k = f.sr.height / sr.height;                       // text scale (old size / new size)
      f.span.animate([{ transform:`translate(${f.sr.left - sr.left}px, ${f.sr.top - sr.top}px) scale(${k})` }, { transform:"none" }],
        { duration:ZOOM, easing:EASE });
      const iw = f.item ? f.item.getBoundingClientRect().width : 0;
      const opening = f.strip.closest(".cat").classList.contains("open");
      if (opening){ scatter(f.strip, f.span.getBoundingClientRect()); return; }
      if (iw && f.iw){
        f.strip.animate([{ transform:`translateX(${f.tr.left - tr.left}px) scale(${f.iw / iw})`, opacity: opening ? 0 : 1 },
                         { transform:"none", opacity: opening ? 1 : 0 }], { duration:ZOOM, easing:EASE });
      }
    });
    openCat = id;
    if (user) history.replaceState(null, "", id ? "#" + id : location.pathname);
    if (id){   // categories keep their places; just make sure the opened one is on screen
      const s = secs[id]; s.querySelector(".strip").scrollLeft = 0;
      setTimeout(() => {
        const r = s.getBoundingClientRect();
        if (r.top < 70 || r.bottom > innerHeight) scrollTo({ top: Math.max(0, scrollY + r.top - 70), behavior: reduce ? "auto" : "smooth" });
      }, user ? ZOOM : 0);
    }
  }

  // ---- product view -----------------------------------------------------------
  const pd = el("div", "pd"); pd.setAttribute("role", "dialog"); pd.setAttribute("aria-modal", "true"); pd.hidden = true;
  document.body.appendChild(pd);
  let lastFocus = null, cameFromList = false, pending = false;

  function openProduct(p){
    const n = Math.max(1, (p.images && p.images.length) || p.photos || 1);
    pd.innerHTML = "";
    pd.setAttribute("aria-label", p.title);
    const x = el("button", "pd-x"); x.type = "button"; x.setAttribute("aria-label", "Close");
    x.innerHTML = '<svg width="16" height="16" viewBox="0 0 14 14" aria-hidden="true"><path d="M1 1L13 13M13 1L1 13" fill="none" stroke="#fff" stroke-width="1.6"/></svg>';
    const media = el("div", "pd-media"), track = el("div", "pd-track");
    for (let i = 0; i < n; i++) track.appendChild(photo(p, i, true));
    media.appendChild(track);
    const dots = el("div", "pd-dots");
    if (n > 1){
      for (let i = 0; i < n; i++){ const d = el("button", i ? "" : "on"); d.type = "button"; d.setAttribute("aria-label", `Photo ${i+1}`);
        d.addEventListener("click", () => track.scrollTo({ left: i * track.clientWidth, behavior:"smooth" })); dots.appendChild(d); }
      const prev = el("button", "pd-nav prev", "←"), next = el("button", "pd-nav next", "→");
      [prev, next].forEach((b, k) => { b.type = "button"; b.setAttribute("aria-label", k ? "Next photo" : "Previous photo");
        b.addEventListener("click", () => track.scrollBy({ left: (k ? 1 : -1) * track.clientWidth, behavior:"smooth" })); media.appendChild(b); });
      track.addEventListener("scroll", () => {
        const i = Math.round(track.scrollLeft / track.clientWidth);
        [...dots.children].forEach((d, j) => d.classList.toggle("on", i === j));
      }, { passive:true });
      media.appendChild(dots);
    }
    const info = el("div", "pd-info");
    const cat = CATS.find(c => c.id === p.cat);
    info.appendChild(el("p", "pd-kicker", cat ? cat.title : ""));
    info.appendChild(el("h2", "pd-title", p.title));
    info.appendChild(el("p", "pd-price", euro(p.price)));
    // options: one row of buttons per Shopify option (Design, Colour, Size …). Placeholders only have sizes.
    const OPTS = (p.options && p.options.length) ? p.options : (p.sizes && p.sizes.length ? [{ name:"Size", values:p.sizes }] : []);
    const VARS = (p.variants && p.variants.some(v => v.opts)) ? p.variants : null;
    const pick = {};
    // the option whose values have their own photo (e.g. Design) — choosing it flips the photos, flipping photos chooses it
    const photoOpt = VARS ? (OPTS.find(o => VARS.some(v => v.image && v.opts[o.name])) || null) : null;
    const imgs = p.images || [];
    const ok = (name, val) => {                     // is there an available variant with this value + the other picks?
      if (soldOut(p)) return false;
      if (!VARS) return !(name === "Size" && (p.soldOutSizes || []).includes(val));
      return VARS.some(v => v.available && v.opts[name] === val && OPTS.every(o => o.name === name || !pick[o.name] || v.opts[o.name] === pick[o.name]));
    };
    const chosen = () => VARS ? VARS.find(v => OPTS.every(o => v.opts[o.name] === pick[o.name])) || null : null;
    const groups = [];
    const priceEl = info.querySelector(".pd-price");
    function refresh(){
      groups.forEach(g => [...g.box.children].forEach(b => {
        const out = !ok(g.name, b.dataset.v); b.disabled = out; b.classList.toggle("out", out);
        b.title = out ? b.dataset.v + " — sold out" : "";
        b.setAttribute("aria-checked", pick[g.name] === b.dataset.v);
      }));
      const missing = OPTS.find(o => !pick[o.name]);
      const v = chosen();
      if (v) priceEl.textContent = euro(v.price);
      note.textContent = "";
      if (soldOut(p)){ add.disabled = true; add.textContent = "SOLD OUT"; return; }
      if (missing){ add.disabled = true; add.textContent = "CHOOSE " + missing.name.toUpperCase(); return; }
      if (VARS && (!v || !v.available)){ add.disabled = true; add.textContent = "SOLD OUT"; return; }
      add.disabled = false; add.textContent = "ADD TO BAG";
      const st = v ? v.stock : p.stock;
      if (st > 0 && st <= 3) note.textContent = `Only ${st} left.`;
    }
    function choose(name, val, fromScroll){
      pick[name] = val; refresh();
      if (!fromScroll && photoOpt && name === photoOpt.name){
        const v = VARS.find(x => x.opts[name] === val && x.image), i = v ? imgs.indexOf(v.image) : -1;
        if (i >= 0) track.scrollTo({ left: i * track.clientWidth, behavior: reduce ? "auto" : "smooth" });
      }
    }
    OPTS.forEach(o => {
      if (o.values.length === 1) pick[o.name] = o.values[0];            // nothing to choose
      const wrap = el("div", "pd-opt");
      if (OPTS.length > 1 || o.name !== "Size") wrap.appendChild(el("p", "pd-opt-name", o.name.toUpperCase()));
      const box = el("div", "pd-opts"); box.setAttribute("role", "radiogroup"); box.setAttribute("aria-label", o.name);
      o.values.forEach(val => { const b = el("button", null, val); b.type = "button"; b.dataset.v = val; b.setAttribute("role", "radio");
        b.addEventListener("click", () => choose(o.name, val)); box.appendChild(b); });
      wrap.appendChild(box); info.appendChild(wrap); groups.push({ name:o.name, box });
    });
    if (photoOpt){                                   // swiping to a design's photo picks that design
      let t = 0;
      track.addEventListener("scroll", () => { clearTimeout(t); t = setTimeout(() => {
        const url = imgs[Math.round(track.scrollLeft / track.clientWidth)];
        const v = url && VARS.find(x => x.image === url);
        if (v && pick[photoOpt.name] !== v.opts[photoOpt.name]) choose(photoOpt.name, v.opts[photoOpt.name], true);
      }, 140); }, { passive:true });
    }
    const add = el("button", "pd-add", "ADD TO BAG"); add.type = "button";
    const note = el("p", "pd-note");
    refresh();
    add.addEventListener("click", () => {
      if (!BAG_ON){ note.textContent = "The online shop opens soon — this button will go to the bag."; return; }
      const v = chosen();
      const label = OPTS.filter(o => o.values.length > 1).map(o => (o.name === "Size" ? "SIZE " : "") + pick[o.name]).join(" · ");
      Bag.add(p, v, label, pick.Size || null); add.textContent = "ADDED ✓"; setTimeout(refresh, 1400);
      Bag.open();
    });
    info.append(add, note);
    const desc = el("div", "pd-desc");
    if (p.descHtml) desc.innerHTML = p.descHtml; else desc.textContent = p.desc || "";   // descHtml is cleaned in shop.mjs
    if (desc.textContent.trim()) info.appendChild(desc);
    pd.append(media, info, x);
    x.addEventListener("click", closeProduct);
    lastFocus = document.activeElement;
    pd.hidden = false; document.body.classList.add("pd-on");
    requestAnimationFrame(() => pd.classList.add("in"));
    x.focus({ preventScroll:true });
  }
  function closeProduct(){
    if (pd.hidden) return;
    if (cameFromList){ cameFromList = false; history.back(); return; }   // hashchange hides it
    history.replaceState(null, "", openCat ? "#" + openCat : location.pathname); hideProduct();
  }
  function hideProduct(){
    pd.classList.remove("in"); document.body.classList.remove("pd-on");
    setTimeout(() => { if (!pd.classList.contains("in")) pd.hidden = true; }, 260);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll:true });
  }
  list.addEventListener("click", e => { if (e.target.closest(".item")) pending = true; });
  addEventListener("keydown", e => {
    if (pd.hidden) return;
    if (e.key === "Escape") closeProduct();
    const t = pd.querySelector(".pd-track");
    if (t && (e.key === "ArrowRight" || e.key === "ArrowLeft")) t.scrollBy({ left:(e.key === "ArrowRight" ? 1 : -1) * t.clientWidth, behavior:"smooth" });
  });

  // ---- bag ----------------------------------------------------------------------
  // Lines live in this browser (localStorage "cs-bag") until Shopify is connected; then the same drawer drives a
  // Shopify cart and CHECKOUT goes to Shopify's hosted checkout (cart.checkoutUrl).
  const Bag = (() => {
    const KEY = "cs-bag";
    let lines = [];
    try { lines = JSON.parse(localStorage.getItem(KEY) || "[]").filter(l => PRODUCTS.some(p => p.handle === l.handle)); } catch (e) {}
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch (e) {} render(); };
    const prod = h => PRODUCTS.find(p => p.handle === h);
    const vof = (p, l) => (p.variants || []).find(v => v.id === l.variant) || null;
    const lprice = (p, l) => { const v = vof(p, l); return v ? v.price : p.price; };
    const vstock = (p, l) => { const v = vof(p, l); return v && v.stock !== undefined ? v.stock : p.stock; };
    const btn = el("button", "bag-btn"); btn.type = "button"; btn.setAttribute("aria-label", "Open your bag");
    const shade = el("div", "bag-shade"), box = el("aside", "bag"); box.setAttribute("aria-label", "Your bag"); box.setAttribute("aria-hidden", "true");
    box.innerHTML = `<div class="bag-head"><h2>YOUR BAG</h2><button type="button" class="bag-x" aria-label="Close the bag"><svg width="16" height="16" viewBox="0 0 14 14" aria-hidden="true"><path d="M1 1L13 13M13 1L1 13" fill="none" stroke="#fff" stroke-width="1.6"/></svg></button></div>
      <ul class="bag-lines"></ul>
      <div class="bag-foot"><p class="bag-sub"><span>SUBTOTAL</span><b></b></p><p class="bag-fine">Shipping and VAT are worked out at checkout.</p>
      <button type="button" class="bag-go">CHECKOUT</button><p class="bag-note" aria-live="polite"></p></div>`;
    if (BAG_ON) document.body.append(btn, shade, box);
    const $l = box.querySelector(".bag-lines"), $sub = box.querySelector(".bag-sub b"), $go = box.querySelector(".bag-go"), $note = box.querySelector(".bag-note");
    function render(){
      const n = lines.reduce((a, l) => a + l.qty, 0), total = lines.reduce((a, l) => a + l.qty * lprice(prod(l.handle) || {}, l), 0);
      btn.innerHTML = `BAG <span>${n}</span>`; btn.classList.toggle("has", n > 0);
      $l.innerHTML = "";
      if (!lines.length) $l.appendChild(el("li", "bag-empty", "Your bag is empty."));
      lines.forEach((l, i) => {
        const p = prod(l.handle), li = el("li", "bag-line");
        const th = photo(p, 0); th.querySelectorAll(".soon-band").forEach(b => b.remove()); th.classList.add("bag-th");
        const mid = el("div", "bag-mid");
        mid.appendChild(el("p", "bag-name", p.title));
        if (l.label || l.size) mid.appendChild(el("p", "bag-size", l.label || "SIZE " + l.size));
        const q = el("div", "bag-qty");
        const minus = el("button", null, "−"), plus = el("button", null, "+"), num = el("span", null, String(l.qty));
        minus.type = plus.type = "button"; minus.setAttribute("aria-label", "One fewer"); plus.setAttribute("aria-label", "One more");
        const cap = vstock(p, l); plus.disabled = cap > 0 && l.qty >= cap;
        minus.addEventListener("click", () => { l.qty--; if (!l.qty) lines.splice(i, 1); save(); });
        plus.addEventListener("click", () => { l.qty++; save(); });
        q.append(minus, num, plus); mid.appendChild(q);
        const right = el("div", "bag-right");
        right.appendChild(el("p", "bag-price", euro(lprice(p, l) * l.qty)));
        const rm = el("button", "bag-rm", "REMOVE"); rm.type = "button"; rm.addEventListener("click", () => { lines.splice(i, 1); save(); });
        right.appendChild(rm);
        li.append(th, mid, right); $l.appendChild(li);
      });
      $sub.textContent = euro(total); $go.disabled = !lines.length; $note.textContent = "";
    }
    const open = () => { if (!BAG_ON) return; render(); document.body.classList.add("bag-on"); box.setAttribute("aria-hidden", "false"); box.querySelector(".bag-x").focus({ preventScroll:true }); };
    const close = () => { document.body.classList.remove("bag-on"); box.setAttribute("aria-hidden", "true"); };
    btn.addEventListener("click", open); shade.addEventListener("click", close); box.querySelector(".bag-x").addEventListener("click", close);
    addEventListener("keydown", e => { if (e.key === "Escape" && document.body.classList.contains("bag-on")){ e.stopImmediatePropagation(); close(); } }, true);
    // CHECKOUT: a fresh Shopify cart from the bag's lines, then straight to Shopify's hosted checkout
    $go.addEventListener("click", async () => {
      const send = lines.filter(l => l.variant).map(l => ({ variant:l.variant, qty:l.qty }));
      if (!LIVE || !send.length){ $note.textContent = "Checkout opens with the shop — these are placeholder products."; return; }
      $go.disabled = true; $go.textContent = "ONE MOMENT…"; $note.textContent = "";
      try {
        const r = await fetch("/.netlify/functions/shop", { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify({ lines: send }) });
        const d = await r.json();
        if (d.checkoutUrl){ location.href = d.checkoutUrl; return; }
        $note.textContent = d.error === "not-configured" ? "Checkout isn't connected yet." : "Couldn't start checkout: " + (d.error || "try again");
      } catch (e) { $note.textContent = "Couldn't reach checkout — check your connection and try again."; }
      $go.disabled = false; $go.textContent = "CHECKOUT";
    });
    render();
    return {
      add(p, v, label, size){
        if (!v && !(p.variants || []).some(x => x.opts)) v = (p.variants || []).find(x => x.size === (size || null)) || (p.variants || []).find(x => x.available) || null;
        const key = v ? v.id : null, l = lines.find(x => x.handle === p.handle && (key ? x.variant === key : x.size === (size || null)));
        if (l){ const cap = vstock(p, l); if (!(cap > 0 && l.qty >= cap)) l.qty++; }
        else lines.push({ handle:p.handle, size:size || null, label:label || "", qty:1, variant:key });
        save(); },
      open, close
    };
  })();

  // ---- routing ----------------------------------------------------------------
  function route(){
    Bag.close();                                   // following a link (or back) closes the bag
    const h = decodeURIComponent(location.hash.slice(1));
    if (h.startsWith("p/")){
      const p = PRODUCTS.find(x => x.handle === h.slice(2));
      if (p){ cameFromList = pending; pending = false; if (openCat !== p.cat) setCat(p.cat); openProduct(p); return; }
    }
    pending = false; cameFromList = false;
    if (!pd.hidden) hideProduct();
    if (secs[h]) setCat(h);
  }
  addEventListener("hashchange", route);
  route();
})();
