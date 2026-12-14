# AGENTS.md

Notes for working on this repository: a 2018 student project (ISAdd-On),
brought back to a working state in 2026. Keep changes small and in the
style of the 2018 code unless the owner asks for more.

## Architecture

* `extension/` is a Firefox add-on (Manifest V2). It is CatBlock (an AdBlock
  fork) with the cat pictures replaced by banners from our server. Almost
  all of it is upstream AdBlock code; the ISAdd-On parts are:
  * `catblock/contentscript.js`: `picinjection._augment` measures a hidden
    ad slot, asks the background for a banner (`action: "xhttp"`) and
    inserts an `<img class="picinjection-image">` before the slot.
    `_getPlacementFor` fits the banner into the slot.
  * `js/background.js`, the block after `setEnabled`: `getIsaddonSettings`
    (user ID and server address from `chrome.storage.sync`), the `xhttp`
    handler (calls `/sql`, fetches the image and returns it as a `data:`
    URL), the `click` handler (opens the redirect tab, calls `/click`),
    `setServerName`, and `onInstalled` (creates the user ID).
  * `options/general.js` and `options/index.html`: server address and user ID.
  * `button/popup.js`: the on/off popup (pause swaps the icon).
* `server/` is Express plus MySQL (`mysql2`). `routes/sql.js` picks the
  scenario (least shown for this user once all seven were shown) and then a
  random banner of the matching size; `routes/click.js` logs clicks.
  Settings come from `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`,
  `DB_NAME` and `PORT`.
* `server/db/isaddon.sql` seeds the database (`docker-compose.yml` mounts it
  into MySQL's init folder; it only runs on an empty volume). Tables:
  `szenar`, `adsize`, `content` (further-reading links), `banner` (scenario +
  size + link + path), `shownSzenar` and `clickedpicture` (logs).

## Gotchas

* **EasyList ignores localhost.** It has `@@://localhost:$generichide` (and
  the same for 127.0.0.1 and private networks), so nothing is hidden on
  `http://localhost:8080/...`. Open the demo page as
  `http://demo.localhost:8080/demo.html`; Firefox resolves `*.localhost` to
  the loopback address.
* **First start is slow.** After install the add-on downloads and parses
  EasyList (about 2 MB, more than 10 seconds). Pages opened before that get
  no hiding rules. The test waits 30 seconds (`WAIT` overrides it).
* **One banner per container.** `_augment` skips a slot whose parent
  already got a banner (`last` / `_hasSibling`). This was intended in 2018
  ("nicht mit Bannern überfluten"). Slots below the fold are queued in
  `ads` and augmented on scroll.
* **Demo page class names.** EasyList also hides wrappers by class (for
  example `.ad-label` and `.billboard.ad`). If a wrapper is hidden, the
  add-on works on the wrapper instead of the slot, or the banner ends up
  hidden. Only the four slot IDs on `demo.html` may match EasyList; check
  new class names against it.
* **Don't use `window.open` for the redirect.** The ad blocker's popup
  blocking closes the tab. The background opens it with `chrome.tabs.create`.
* **Mixed content.** Banners must reach the page as `data:` URLs (fetched in
  the background); an `http://` image on an `https` page is blocked.
* **Size mapping.** The content script doubles the height of wide, flat
  slots (`t.x >= 500 && t.y < 140`) before asking the server. The server
  maps the slot to one of four sizes in `get_picture_size`; compare numbers,
  not the query strings.
* **Firefox automation.** Puppeteer's WebDriver BiDi cannot open
  `moz-extension://` or `about:debugging` pages. To inspect the background,
  load a copy of the add-on with a script that POSTs its state to a local
  listener.
* **Chrome.** Current Chrome does not run Manifest V2 add-ons and the
  AdBlock engine needs blocking `webRequest`. A Chrome version would mean
  porting to Manifest V3 and `declarativeNetRequest`, which is a rewrite.

## Checking a change

```
docker compose up -d --build server   # after server changes
npm run lint                          # 0 errors expected (warnings are upstream)
npm run build
npm test                              # 4 banners + click opens redirect page
```

Check the logs afterwards with
`docker exec isaddon-db-1 mysql -uisaddon -pisaddon isaddon -e "select * from clickedpicture"`.
