# Café Society Valletta — website

The official website for Café Society Valletta, a bar on 13 St John Street, Valletta, Malta.

## Project structure

Static, 8-page HTML site. No build step, no package manager, no framework.

```
index.html       Home
about.html        About
events.html       Events (upcoming/past toggle)
photolab.html     Photo Lab (served at /photolab; old /gallery.html 301s there) — film rolls; a roll with data-gallery opens the same gallery viewer, and its photos get a
                  'Download full res' button (GALLERY_SETS[name].dl = base URL of the originals, hosted off-repo)
lostsouls.html    Lost Souls Club
menu.html         Menu — the printed A5 booklet as a 3D flip book (assets/js/menu.js): closed cover → A4-wide spreads →
                  back cover; pinch-to-zoom on touch screens. Pages = assets/img/menu/menu-NN.jpg (1240px wide) + menu-NN-s.jpg (700px), rendered
                  from the menu PDF; data-pages on #booklet = page count. Missing images show numbered placeholders.
shop.html         The Society Collection — categories open inline in place (product carousel
                  bleeds right); product view = full-bleed swipe photos + info (assets/js/shop.js). Products in
                  assets/js/shop-data.js (PLACEHOLDERS, Shopify-shaped). Plan: Paper/site own the look, Shopify only
                  does bag/checkout + stock. Deep links: shop.html#apparel, shop.html#p/<handle> (e.g. #p/apparel-test-1).
                  Shopify (headless): netlify/functions/shop.mjs reads products from thesocietycollection.myshopify.com via the
                  Storefront API (Netlify env SHOPIFY_STOREFRONT_TOKEN + SHOPIFY_STORE_DOMAIN — never in the repo) and makes the
                  cart at checkout. Collections map to categories by name; products in no matching collection are guessed from product type/title (GUESS in shop.mjs), else Retail. Bag drawer + live products only when the shop is open
                  (SHOP_COMING_SOON false) or at shop.html?preview; otherwise the placeholders show.
meetme.html       Meet Me at Society — UNLISTED (noindex, not in nav), served at /meetme (_redirects sends the old /meetmeatsociety there).
                  Menu bar: desktop = always on (no auto-hide); phone = sits on the casing's top band and the whole monitor slides
                  up (--mmh) to tuck both away; tap/swipe at the top slides it back. The page opens with the bar showing
                  (<html class="mm-bar-on"> in meetme.html) and tucks it 2s later (Chef, Oct 2026).
                  Sticky note (.mm-note): never stays out — retracts to its peek 5s after a tap/swipe or 1.2s after the mouse
                  leaves; hover opens it only on real-mouse devices; [x] removes it for the visit (sessionStorage). Background = the beige
                  computer (assets/img/p-meetme-computer.webp/.png); .mm-screen sits exactly over its green screen for content.
                  The tube plays assets/video/mm-intro[-desk] (once) then mm-idle[-desk] (loop), .mp4 H.264 or .webm VP9, pre-rendered
                  with the glass curve/mask/shading as drop-ins for the screen rectangle.

barneybook.html   Barney Book — the house recipe book (assets/js/barneybook.js). SOURCE OF TRUTH = the STAFF ROOM app (Chef, 15 Dec 2026): the
                  page fetches /barneybook.json (proxied in _redirects to STAFF ROOM's read-only barneyBookFeed function), waits 2.5 s, then
                  falls back to the device's last copy, then assets/js/barneybook-data.js. Don't edit recipes in barneybook-data.js any more;
                  edit them in STAFF ROOM (KNOW-IT-ALL > BARNEY BOOK). Comments + suggested edits: netlify/functions/barneybook.js (Coda).
csstaffroom/      STAFF ROOM show (Café Society edition) — UNLISTED (noindex, not in nav), served at /csstaffroom. Built elsewhere
                  (cs_best_case/v3 build.py + strip_pub.py) and copied in as one index.html + img/; <base href="/csstaffroom/">
                  added so img/ paths work with or without the trailing slash. Don't hand-edit; rebuild and replace.
                  #why = WHAT'S IN IT FOR YOU (staff infographic), #join = 'Get in on it' survey → netlify/functions/interest.mjs →
                  Coda "Society Nightly Reports" → Staff Interest (same CODA_API_TOKEN as comment.mjs).
staffroom/        STAFF ROOM show, generic bar edition (sample bar The Copper Fox, owner shown as "Boss") — UNLISTED (noindex),
                  served at /staffroom. Built by cs_best_case/v3/build_sr.py; same copy-in rules as csstaffroom/.
staffroom/manifesto/  "A Manifesto From Behind the Bar" scroll page — UNLISTED (noindex), served at /staffroom/manifesto. Built elsewhere
                  (manifesto_page/manifesto.html, also a claude.ai artifact) + img/; <base href="/staffroom/manifesto/">. Keep this folder
                  when replacing staffroom/ on a rebuild.
translate/        NOT IN THIS REPO: /translate/* (and Firebase's /__/*) are proxied in _redirects to society-staff-sandbox.web.app/translate/,
                  the translation programme page (Chef, Dec 2026). Edit it in the STAFF ROOM sandbox, not here.
tip.html          Tip Jar — UNLISTED (noindex, not in nav), served at /tip, for QR codes. Chef's Paper design: frosted pill (€ amount + round TIP), payment marks + Stripe line, "100% goes to the staff"; no box.
                  assets/js/tip.js posts the amount to netlify/functions/tip.mjs, which makes a Stripe Checkout Session for exactly
                  that amount (Netlify env STRIPE_SECRET_KEY = Stripe restricted key, Checkout Sessions: Write — set by Chef, never in
                  the repo) and the browser goes to Stripe; Stripe returns to /tip?thanks=1. Without the key the function answers
                  503 and TIP opens the fixed payment link https://buy.stripe.com/6oU5kE3PF3lef8t0TE9sk0t instead.
                  Background = Chef's tip jar photo: p-bg-tip-mobile2.jpg (phone) / p-bg-tip-desktop4.jpg (photo centred on black, no blur
                  ). Comment card tab (bottom corner) → netlify/functions/comment.mjs → Coda "Society Nightly Reports"
                  → Comment Cards (CODA_API_TOKEN needs write access to that doc); listed in the next morning's Daily Society Report.
stevan.html       PRIVATE style worksheet "Steve's Moodboard" for the bartender channel (Chef, Dec 2026) — UNLISTED (noindex, not in nav), served at /stevan.
                  Password gate; the content is AES-GCM encrypted in the page with a key derived (PBKDF2) from the password,
                  which is NOT in this repo — never commit it. Styled like the site (CS Neutra, About paper, white logo; all inlined). Built outside the repo (sbbuild: society.mjs → template-6-society.html, then build.mjs <pw> template-6-society.html stevan; data.json,
                  copy in the project files); rebuild rather than hand-edit, and update EXPECT in the function after every rebuild (the salt changes).
                  Autosaves (as he types and when he leaves the page) to netlify/functions/stylebook.mjs → Netlify Blobs store
                  "stylebook" key "specbook" (incl. likes/dislikes/rated suggestion videos; suggestions live encrypted in data.json "suggest", salt fixed in sbbuild/salt.txt so EXPECT stays), and copies the answers as JSON to Coda "Society Nightly Reports" → Bartender Channel Worksheet.

pablo.html        PRIVATE dashboard for Pablo (Society Collection marketing + online shop; Chef, Dec 2026) — UNLISTED (noindex, not in nav),
                  served at /pablo. Same look and password gate as stevan.html; content AES-GCM encrypted, key from a password (PBKDF2) that is NOT in
                  this repo. Built outside the repo (project files pablo_moodboard/: content.html + shell.html, `PABLO_PW=... node build.js`): rebuild
                  and copy index.html here as pablo.html; don't hand-edit. Pages: PRODUCT WORKSHEET (reads the live products from
                  netlify/functions/shop.mjs; 1-5 photos + alt text each, READY to ship), BOARD (links, photo/video uploads, notes, tags,
                  more like this / not for me, comments), INSTAGRAM moodboard (12-post grid, pillars, launch questions), then the look tools.
                  Saves (browser + server) to netlify/functions/pablobook.mjs → Netlify Blobs store "stylebook" key "pablo" (+ uploads as
                  "pablo-f/<id>/<part>", 4 MB parts), copied to Coda Bartender Channel Worksheet (row "Pablo"). PBKDF2 salt fixed
                  (pablo_moodboard/salt.txt) so EXPECT in pablobook.mjs stays; build.js prints EXPECT if the salt or password changes.
                  YOUR STYLE page reads his saves back and sets defaults; it never writes copy for him.
staffsurvey.html  PRIVATE staff worksheet "LET'S GET ALL THE INFO IN EVERYONE'S HEADS WRITTEN DOWN" (Chef, 11 Dec; v3 rebuilt 13 Dec 2026) — UNLISTED (noindex,
                  not in nav), served at /staffsurvey. Password gate like pablo.html (AES-GCM content, PBKDF2 key from a password NOT in this repo).
                  v3 source = ONLY the Google Doc "Cafe Society Floor Staff Training & SOPs": 8 positions (PREP … PM BAR 2) with numbered
                  opening / during-shift / closing steps staff can edit, reorder, move between positions, add, remove; the 13 manual codes
                  (editable, add); house-knowledge topics (LSC, local legends, drag/burlesque, diva dollars, … + add topic); places per KNOW IT ALL
                  map category; 📎 photo/GIF/video on any step, code or place (uploaded in 4 MB parts to Blobs "staffsurvey" f/<id>/<part>, GET joins them) (13 Dec: no XP/levels; bar steps filled from the STAFF ROOM checklist + "Best guess" lines). Built outside the repo (project files staff_survey/v3/: data.py -> data.json, shell.html,
                  `SURVEY_PW=... node build.js`; copy index.html here as staffsurvey.html). Answers in localStorage "ss3-a" until SEND → netlify/functions/
                  staffsurvey.mjs (v:3) → Netlify Blobs "staffsurvey" r/<id> + Coda "Society Nightly Reports" → Staff Glossary & Info Survey (row per
                  response id; Answers JSON has `changes` = every edit in plain words). Salt fixed (salt.txt) so EXPECT stays.
                  19 Dec 2026 (Chef): accepted staff answers are laid over the encrypted sheet at load. The page holds only line ids
                  (STRUCT); the wording is PRIVATE, in Coda "Society Nightly Reports" → Staff Survey Wording (edit it there, live within
                  a minute), served by GET ?u=1 with the password key. Never put that wording in this repo. migrate() keeps what
                  staff have typed when the wording changes. Part 6 = STAFF COCKTAIL SURVEY (33 cocktails from the menu doc, 27
                  questions, 5 answers completes one; CK_LIST / CK_Q) → Coda Staff Cocktail Survey, one row per answer. The page was
                  edited directly (the v3 build does not have these parts: don't rebuild over it). Health: GET ?check=1 (counts only).
assets/css/style.css   Single stylesheet for all 7 pages. Pages 2–6: phone (<700px) = Paper phone
                        artboards; 700–899px = phone column zoomed; ≥900px = Paper "Desktop 1440"
                        artboards (same layout, one centred 720px column). Rule: menu bar, body and
                        footer always share the same side edges (32px phone / the 720 column desktop).
assets/fonts/          Site font "CS Neutra" (free stand-in for Neutraface Text): Josefin Sans for weights
                        under 350 (thin/light), Jost from Book up. Self-hosted WOFF2, SIL OFL licences included.
assets/js/main.js      Shared helpers + the pages 2–6 menu bar (always visible; transparent bars get a
                        backing on scroll — HOUSE STYLE (Chef, Oct 2026): every page's bar is clear at the top and a light frost once
                        scrolled: ~20% tint (dark rgba(10,10,10,.2), About paper .2, Collection navy .2) + backdrop blur 1.5px.
                        Use it on any new page too) + About section open/close + About gallery viewer (tile zooms out into a
                        3-wide phone / 5-wide desktop grid of prints). Photo sets + chosen covers live in assets/js/gallery-photos.js (window.GALLERY_SETS; coverCrop = hand-cropped <dir>-cover.jpg).
assets/js/events.js    Events Calendar — month grids generated in JS. Events load LIVE from the "Events"
                        Google Calendar via netlify/functions/events.js; EVENTS is a fallback snapshot, WEEKLY
                        holds the standing Sunday Lost Souls Club.
netlify/functions/events.js  Netlify Function (zero-dependency, no build step): fetches the calendar's PUBLIC iCal
                        feed, returns upcoming events as JSON. Needs the calendar shared publicly with full
                        details. No API key. Event description parsing: Instagram/SoundCloud/Spotify/YouTube/Bandcamp/RA/TikTok
                        URLs → artist icon links ("Name: <url>" groups them by artist); image URL → poster; any other URL →
                        "More info" (short text on its line, e.g. "Tickets:", becomes the label); YouTube/Vimeo → "Watch",
                        cafesocietyvalletta gallery URL → "Photos"; several links allowed. Feed starts 1 Oct 2026 (FIRST_DAY)
                        and keeps all past events (no lifespan yet); past days show faded, kicker "Past event:".
                        STAFF ROOM NIGHTS (Chef, 18 Dec 2026): it also reads STAFF ROOM's read-only feed (STAFFROOM_FEED,
                        sandbox eventsFeedSandbox until STAFF ROOM's go-live, then eventsFeed): new nights the events manager
                        marks READY TO SHARE in MUSIC & ACTS (only nights entered from 18 Dec 2026 on). Same day + same title in
                        both = the STAFF ROOM one shows. Feed down = calendar events only.
                        Photo Lab deep link: /photolab#<data-slug> opens that roll (e.g. #qlv-pride).
                        FULL-SCREEN POSTER (Chef, 19 Dec 2026): tapping the poster in the open event shows it whole on black
                        (.ev-full, posterFull in events.js): pinch / wheel zoom to 5x, drag when zoomed, double-tap 2.5x; a tap,
                        the plain x or Escape closes it and leaves the event open. Logo stand-ins don't open. Tap anywhere else
                        still closes the event. STAFF ROOM posters are A4 portrait (its crop guide).
                        TEXT POSTER (Chef, 28 Dec 2026): an event with no artwork (calendar or STAFF ROOM) gets a white-on-black
                        poster drawn in the browser (textPoster/dress in events.js, 990x1400 JPEG, CS Neutra): title in capitals
                        + artists ("Name: <link>" names, or the feed's artists[] = the STAFF ROOM act). Replaced by real artwork
                        as soon as it's uploaded. Lost Souls Club and MasterTape keep their own default posters.
                        LINEUP (Chef, Dec 2026): STAFF ROOM nights carry lineup [{name, time}] (performance times, running order);
                        the open event lists them under the location (.lineup). None set = nothing shown.
assets/js/grain.js     Film-grain layer (8 tiles in assets/img/grain/, 12 fps, mix-blend screen so only dark areas get grain).
                        REMOVED from all pages on Chef's request (Oct 2026); file kept in case it comes back — re-add
                        <script src="assets/js/grain.js" defer></script> to a page to turn it on.
assets/js/chars.js     Home "Characters" parade frame clock — keeps the line's step and every
                        figure's pose change on the same 1.5 fps frame (one jump per frame).
assets/js/meetme.js    Meet Me at Society board on the green screen. Home: [ WRITE A POST ] button (typing anywhere also opens it)
                        + POST FEED (newest first, rows link to #p/<id>; post pages not built yet).
                        Feed: the magnifying glass at the end of SHOW> folds out SEARCH> (hidden otherwise; folding away clears it); it filters as you type (subject + author in the browser, post text via GET ?q=); the DATE header opens
                        a month calendar ([<] [>], days with posts underlined) — picking a day scrolls to it (or the next earlier day with posts). #new = NEW POST screen:
                        NAME (remembered in localStorage "mm-name"), SUBJECT (44 chars = one feed line), POST (5000), PHOTOS
                        (max 4; shrunk in the browser to a JPEG <= 1 MB, long side <= 1600 px). VT323 font.
                        POST box (new + edit) has a toolbar on top: [B] [I] [U] [H] + [☺] 8-bit emoji pop-up (library in assets/js/mm-emoji.js,
                        stored as :name: codes) + [ SIZE v ] drop-down (SMALL/NORMAL/LARGE/X-LARGE); they
                        wrap the selection in markers **bold** *italic* __underline__ ==highlight== [SMALL]/[BIG]/[HUGE]..[/..] (comments: plain, no tools);
                        the body is stored as plain text and rich() (meetme.js + mmadmin.html) turns markers into <b>/<i>/<u> after escaping.
                        Posts are shared via netlify/functions/meetme.mjs (Netlify Blobs; photos stored as img/<id>-<n>); new posts
                        wait in a queue until approved on mmadmin.html ("SYSOP CONSOLE", unlisted, key = Netlify env MEETME_ADMIN_KEY;
                        shows body + photos; reject/delete also deletes the photos). #p/<id> = POST WINDOW over the feed (email
                        layout FROM/SENT/SUBJ, body, photos in real colour; click a photo = lightbox outside the bent glass), then a
                        reddit-style COMMENTS thread (replies nest; every comment vetted in the SYSOP CONSOLE). The poster's browser
                        keeps an owner key (localStorage "mm-keys") → [ EDIT POST ] (back to the queue) / [ DELETE ] (immediate). Intro: boot prompt typed live, wipe, logo clip.
                        Mouse over the screen = 8-bit green pointer drawn inside the screen (bent by the CRT filter). Touch screens: the curve relaxes to
                        flat while a text box is focused (native caret/handles sit on the flat text), bends back on leaving it. [FULLSCREEN] =
                        flat full-window terminal (screen moved to <body>), <- GO BACK returns.
                        All screen copy is written as the 8-bit terminal would print it (Chef's rule; only exception: photo
                        attachments on posts). Screen content is bent with the same CRT barrel as the clips: SVG
                        feDisplacementMap with assets/img/mm-warp-{phone,desk}.png (sRGB). WebKit (Safari, all iPhone browsers) puts the
                        filter origin at the monitor corner, so meetme.js offsets the map by the screen offset there (found with
                        /meetme?calib). mm-warp2-*.png = abandoned linearRGB attempt, unused.
assets/img/            Photos. Files prefixed `p-` were pulled directly from the Paper
                        design file's asset URLs; the rest (gallery-*.jpg) are pre-existing
                        site photos used for content the Paper mockups didn't specify
                        (e.g. real event photos vs. their placeholder cards).
```

`index.html` must stay at the repository root — Netlify serves it as-is with no build command.

No build tooling. package.json exists ONLY so Netlify installs @netlify/blobs for netlify/functions/meetme.mjs (shop.mjs needs no packages)
(still no build command). Don't add other dependencies without a reason that requires it.

## Publishing workflow

1. **Paper.design** is the visual design source. Design changes happen there first.
2. Design changes get translated into this repo's HTML/CSS/JS, matching the codebase's
   existing conventions rather than pasting Paper's raw export.
3. **GitHub** (`cafe-society-valletta/website`) is the permanent code and version-history
   source. Every change is committed and pushed here.
4. **Netlify** auto-deploys the `main` branch on every push — no manual deploy step.
   Live at `cafesocietyvalletta.com` (custom domain) and `cafesocietyvalletta.netlify.app`.

So the loop is: **edit in Paper → implement in code → commit → push to `main` → Netlify
deploys automatically.** There is no separate "deploy" action beyond pushing to `main`.

## Safety rules

- **Never commit passwords, API keys, private customer information, or credentials.**
- The repository is **public** (Netlify charges for org-owned private repos) — treat
  everything committed here as publicly visible, permanently (git history persists even
  if a file is later removed).
- Don't add a build command or package.json unless the project actually starts needing one.
- Don't redesign or modify the site's design/content unless specifically asked — this repo
  reflects a deliberate design pass matched to the Paper file; unrequested changes should
  not be made opportunistically.

## Local preview

`.claude/launch.json` + `.claude/serve.py` run a local static server for previewing changes
before pushing (used by Claude Code's preview tooling). Both are gitignored — they're local
dev convenience only, not part of the deployed site.
