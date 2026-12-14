// End-to-end test: starts Firefox with the add-on, opens the demo page and
// checks that the ad slots were replaced by ISA banners from the server.
// Needs the back end (docker compose up -d) and an installed Firefox
// (set FIREFOX to its path if it isn't in the default place).
import puppeteer from "puppeteer-core";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const server = process.env.SERVER || "http://localhost:8080";
// EasyList leaves localhost alone (@@://localhost:$generichide), so the
// demo page is opened under another name that also points to this machine.
const demo = process.env.DEMO || "http://demo.localhost:8080/demo.html";
const candidates = [
    process.env.FIREFOX,
    "C:/Program Files/Mozilla Firefox/firefox.exe",
    "/usr/bin/firefox",
    "/Applications/Firefox.app/Contents/MacOS/firefox"
].filter(Boolean);
const executablePath = candidates.find(p => fs.existsSync(p));
if (!executablePath) {
    throw new Error("Firefox not found; set FIREFOX to its path");
}

const browser = await puppeteer.launch({
    browser: "firefox",
    executablePath,
    headless: process.env.HEADLESS !== "0",
    acceptInsecureCerts: true,
    extraPrefsFirefox: { "xpinstall.signatures.required": false }
});
let failed = false;
try {
    await browser.installExtension(path.join(root, "extension"));
    // The ad blocker downloads and parses EasyList right after install,
    // which takes a while; ads are only hidden once that is done.
    await new Promise(r => setTimeout(r, Number(process.env.WAIT || 30000)));

    const page = await browser.newPage();
    await page.setViewport({ width: 1200, height: 1000 });
    await page.goto(demo, { waitUntil: "load" });

    let banners = [];
    for (let i = 0; i < 30 && banners.length < 4; i++) {
        await new Promise(r => setTimeout(r, 1000));
        // Slots below the visible area get a banner once they are scrolled to.
        await page.evaluate(i => window.scrollTo(0, i % 2 ? document.body.scrollHeight : 0), i);
        banners = await page.$$eval("img.picinjection-image", imgs => imgs.map(img => ({
            slot: img.nextElementSibling && img.nextElementSibling.id,
            slotSize: img.nextElementSibling && img.nextElementSibling.style.width + " x " + img.nextElementSibling.style.height,
            size: img.style.width + " x " + img.style.height,
            loaded: img.complete && img.naturalWidth > 0
        })));
    }
    console.log(JSON.stringify(banners, null, 2));
    await page.evaluate(() => window.scrollTo(0, 0));
    await new Promise(r => setTimeout(r, 500));
    if (process.env.SCREENSHOT) {
        await page.screenshot({ path: process.env.SCREENSHOT, fullPage: true });
    }
    if (banners.length < 4 || banners.some(b => !b.loaded)) {
        failed = true;
        console.error("FAIL: expected 4 loaded banners");
    } else {
        console.log("OK: all 4 ad slots show an ISA banner");
    }

    // Clicking a banner opens the redirect page with the banner's link.
    const opened = new Promise(resolve => browser.once("targetcreated", t => resolve(t)));
    await page.click("img.picinjection-image");
    const target = await Promise.race([opened, new Promise(r => setTimeout(() => r(null), 10000))]);
    const tab = target && await target.page();
    if (tab) {
        await tab.waitForFunction(() => location.href !== "about:blank", { timeout: 10000 }).catch(() => {});
    }
    await new Promise(r => setTimeout(r, 3000));
    const urls = (await browser.pages()).map(p => p.url());
    console.log("tabs:", urls);
    const url = urls.find(u => u.includes("weiterleitung")) || (tab ? tab.url() : "");
    console.log("click opened:", url);
    if (!/\/weiterleitung\.html\?url=https?%3A/.test(url)) {
        failed = true;
        console.error("FAIL: clicking a banner did not open the redirect page");
    } else {
        console.log("OK: clicking a banner opens the redirect page");
    }
} finally {
    await browser.close();
}
process.exit(failed ? 1 : 0);
