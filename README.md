# ISAdd-On

A browser add-on that works like an ad blocker, but instead of only hiding ads
it shows banners about information security in their place.

> **This is a slightly improved version of the original add-on** from the
> *ISA-Projekt* (6th semester, business informatics, DHBW Stuttgart, summer
> 2018), written by a team of four students. The idea comes from our preprint
> *Konzeptualisierung einer Kampagne zur Etablierung von Information Security
> Awareness in Unternehmen* (2018).

![The demo news page with the add-on running: its four ad slots show information security banners](docs/demo.png)

## How it works

* **The add-on** is built on [CatBlock](https://github.com/CatBlock/catblock),
  an AdBlock fork that replaced ads with cat pictures. The ISAdd-On asks a
  server for an information security banner of the right size instead. It
  hides ads with EasyList, measures each hidden ad slot, and puts a banner
  there. Clicking a banner opens a short redirect page and then a website
  with more on the topic.
* **The banners** (176 of them) cover seven scenarios: Environment Security,
  Identity, Mobile, Non-Compliance, Privacy, Software and Web. Each comes in
  the four common ad sizes: square 200×200, skyscraper 120×600, leaderboard
  468×60 and billboard 970×250.
* **The server** (Express and MySQL) picks the banner. Each user first sees
  every scenario once. After that, the server picks one of the scenarios
  that user has seen least. It logs which scenario each user saw and which
  banner they clicked, using a random ID the add-on creates when it is
  installed. In 2018 this data was used to evaluate a five-day test run.
* **Dosage.** At most one banner goes into each container on a page, and
  ads below the visible part of the page only get a banner once you scroll
  to them. That way people aren't flooded with banners.

## Run it

You need [Docker](https://www.docker.com/), [Node.js](https://nodejs.org/)
and Firefox.

1. Start the back end (database and server on http://localhost:8080):

   ```
   docker compose up -d
   ```

2. Build the add-on and start Firefox with it:

   ```
   npm install
   npm run build     # dist/isadd-on-1.6.0.zip
   npm start         # opens Firefox with the add-on and the demo page
   ```

3. Wait about half a minute after the first start. The ad blocker
   downloads and parses EasyList first; until then no ads are hidden.

### Install the add-on

* **To try it:** `npm start`, or open `about:debugging` in Firefox, click
  *This Firefox* → *Load Temporary Add-on* and select
  `extension/manifest.json`. A temporary add-on is removed when Firefox
  closes.
* **To keep it installed:** Firefox only installs signed add-ons
  permanently. Either sign `dist/isadd-on-1.6.0.zip` as an unlisted add-on
  on [addons.mozilla.org](https://addons.mozilla.org/developers/), or use
  Firefox Developer Edition or ESR with `xpinstall.signatures.required` set
  to `false`.

The add-on talks to `http://localhost:8080` by default. To use another
server, change the address on the options page (*General* tab).

### The demo page

`server/public/demo.html` is a made-up news site, *Das Beispielblatt*. It has
four ad slots with exactly the banner sizes: a leaderboard in the masthead, a
square in the sidebar, a skyscraper in the right rail, and a billboard below
the article. Without the add-on they are striped placeholders; with it, each
shows an ISA banner. Open it as **http://demo.localhost:8080/demo.html**, not
as `localhost`. EasyList deliberately doesn't hide anything on `localhost` and
private IP addresses, but Firefox sends any `*.localhost` name to this machine
too.

### Test

```
npm test
```

This starts Firefox with the add-on and opens the demo page. It then checks
that all four ad slots show a banner, and that clicking one opens the
redirect page. It needs the back end running. If Firefox is not in its
default place, set `FIREFOX` to its path.

## Changes from the 2018 original

The banners, scenarios, database, banner choice and the add-on's look are
the 2018 originals. What changed:

* **Browser.** Chrome no longer runs Manifest V2 add-ons, and the AdBlock
  engine underneath depends on them. The add-on now targets Firefox, which
  still runs them. It has a Firefox add-on ID and builds with `web-ext`.
* **Server address.** The 2018 server (`isaddon.dhbw-stuttgart.de`) is gone.
  The add-on now uses `http://localhost:8080` by default. The address field
  on the options page was disabled and only accepted `.com`/`.org`/… names;
  it now works and takes any `http(s)` address.
* **Click tracking.** A misspelled variable (`trackingPixel` instead of
  `trackPixel`) made every click throw an error, so clicks were never
  logged. Clicks are now sent by the background script, and the server
  stores the banner's path.
* **User ID.** The code that creates a missing user ID called functions and
  variables that didn't exist there. Fixed in the background script and on
  the options page.
* **Scenario logging.** The server picked a scenario twice per request, once
  to log it and once to choose the banner. So the logged scenario was often
  not the one shown. It now picks once.
* **Size matching.** Ad slot sizes were compared as strings (`"90" > "190"`
  is true), which sometimes put billboards into small slots. They are now
  compared as numbers.
* **Server errors.** A database error crashed the server, and `/click` never
  answered, so requests hung. Errors now return a status code, and empty
  results return `204`.
* **https pages.** Banners were loaded over `http://`, which browsers block
  on `https` pages. The add-on now fetches them in the background and
  passes them to the page as `data:` URLs.
* **Redirect.** Clicking a banner used `window.open`, and the ad blocker's
  own popup blocking closed that tab again. The 2018 code has a comment
  saying so. The redirect page now opens as a normal tab. Its link is URL
  encoded, so addresses with `&` arrive whole. The redirect page only
  forwards to `http(s)` addresses and no longer writes the parameter into
  the page as HTML.
* **Ads below the visible area** never got a banner. The queue for them
  was emptied on `window.onload`, usually after the ads had been queued.
  On the second try, the one-banner-per-container check also skipped the
  queued ad. Both are fixed.
* **jQuery injection** went into whichever tab was active, not the tab that
  asked for it.
* **Database.** Access data now comes from environment variables instead of
  being written into `db.js`. The server uses `mysql2`, since the old
  `mysql` driver can't log in to MySQL 8. Banner paths are stored relative
  to the server, and the 2018 testers' view and click logs are not included.
* **Docker.** `docker compose up` starts MySQL with the banner data and the
  server.
* **Demo page and test.** A made-up news page to try the add-on on.
  `npm test` checks it end to end in Firefox.
* **Website.** The landing page links to this repository instead of a
  Chrome download, and uses the add-on's own icon instead of the university
  logo. It also links the two papers, now kept in `server/public/docs`.

## Repository layout

```
extension/          the add-on (CatBlock-based, Manifest V2)
  catblock/         contentscript.js: finds hidden ads and inserts banners
  js/background.js  ISAdd-On part at the end: asks the server for banners,
                    logs clicks, opens the redirect page
  options/          options page (server address, user ID)
server/             REST API and website (Express)
  routes/sql.js     GET /sql?width=&height=&uuid=  picks a banner
  routes/click.js   GET /click?uuid=&url=          logs a click
  public/isa/       the banners, one folder per scenario
  public/           landing page, redirect page, demo page, papers
  db/isaddon.sql    database: scenarios, sizes, banners, links
test/e2e.mjs        end-to-end test in Firefox
docker-compose.yml  MySQL and the server
```

## Licenses

* The add-on is based on CatBlock and AdBlock and is under the
  [GNU GPL v3](extension/LICENSE.txt).
* The server, banners and database are under
  [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), as in 2018.
* The website is based on the *Mobiapp* template by
  [Boostraptheme](https://boostraptheme.com/) (CC BY 4.0).
* EasyList is downloaded when the add-on runs. It is not part of this
  repository.
