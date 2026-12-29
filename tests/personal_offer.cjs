// Standalone browser exercise with intercepted files and synthetic discounts only.
const assert = require("node:assert/strict");
const { join } = require("node:path");
const { test } = require("node:test");
const { chromium } = require("playwright-core");

const origin = "http://127.0.0.1:8123";
const markup = `<!doctype html><meta charset="utf-8"><main></main>
  <script type="module">
    import { personalOffer } from "/personal-offer.js";
    // HA's scoped custom-element registry can expose a non-iterable form.elements.
    Object.defineProperty(HTMLFormElement.prototype, "elements", {
      get() { throw Error("Method not implemented."); },
    });
    const root = document.querySelector("main").attachShadow({ mode: "open" });
    window.previews = [];
    window.mount = (lang) => root.replaceChildren(personalOffer(lang, card => previews.push(card)));
    window.timers = new Set();
    const start = window.setTimeout, stop = window.clearTimeout;
    window.setTimeout = (fn, delay, ...args) => {
      const id = start(fn, delay, ...args);
      if (delay === 600000) timers.add(id);
      return id;
    };
    window.clearTimeout = id => { timers.delete(id); stop(id); };
    mount("sv");
  </script>`;

test("manual discounts stay local, require a valid product and expire in the browser", async (t) => {
  const browser = await chromium.launch({ headless: false, slowMo: 55 });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 320, height: 720 }, timezoneId: "America/New_York", serviceWorkers: "block",
  });
  page.setDefaultTimeout(4000);
  const failures = [];
  page.on("pageerror", (e) => failures.push(e.message));
  page.on("console", (msg) => failures.push(msg.text()));
  await page.route("**/*", (route) => {
    const url = route.request().url();
    if (url === origin + "/") return route.fulfill({ contentType: "text/html", body: markup });
    if (url === origin + "/personal-offer.js") {
      return route.fulfill({ path: join(__dirname, "../custom_components/citygross/personal-offer.js") });
    }
    failures.push("Unexpected request");
    return route.abort();
  });
  // Sweden is already on July 15. The simulated browser is still on July 14.
  await page.clock.install({ time: new Date("2026-07-14T22:30:00Z") });
  await page.goto(origin);
  const summary = page.locator("summary");
  const product = page.getByLabel("Varunamn");
  const amount = page.getByLabel("Rabatt", { exact: true });
  const unit = page.getByLabel("Enhet");
  const date = page.getByLabel(/Giltig till/);
  const preview = page.getByRole("button", { name: "Visa rabatt" });
  const cards = () => page.evaluate(() => window.previews);
  const empty = async () => {
    assert.deepEqual(await page.locator("input").evaluateAll((fields) => fields.map((f) => f.value)), ["", "", ""]);
    assert.equal(await page.locator("select").inputValue(), "kr");
    assert.equal(await page.evaluate(() => window.timers.size), 0);
  };
  await summary.waitFor();
  assert.equal(await summary.innerText(), "Jämför en egen rabatt");
  assert.equal(await product.isVisible(), false);
  await summary.press("Enter");
  await page.getByText(/Uppgifterna stannar i webbläsaren/).waitFor();
  assert.equal(await page.locator("form").getAttribute("autocomplete"), "off");
  assert.equal(await date.getAttribute("min"), "2026-07-15");
  await amount.fill("12,50");
  await date.fill("2026-07-15");
  for (const invalid of [
    "Hela köpet", "Hela kundvagnen", "Alla varor", "Shopping cart", "Rabattkod", "Kod 123456", "ABC123", "PIN",
    "https://example.test", "ost.se", "sms:1234", "test@example.test", "Mjölk\u202e",
    "<img src=x>", "Hej du har fått rabatt", "A".repeat(51),
  ]) {
    await product.fill(invalid);
    await preview.click();
    assert.equal(await product.evaluate((el) => el.validity.customError), true, invalid);
  }
  await product.fill("  Eko   Havredryck  ");
  await unit.selectOption("%");
  for (const invalid of ["", "0", "0,00", "-5", "1e2", "10.999", "100,01", "101", "123456"]) {
    await amount.fill(invalid);
    await preview.click();
    assert.equal(await amount.evaluate((el) => el.validity.customError), true, invalid);
  }
  await amount.fill("12,50");
  await unit.selectOption("kr");
  await date.fill("2026-07-14");
  await preview.click();
  assert.equal(await date.evaluate((el) => el.validity.customError), true);
  await date.fill("2026-07-15");
  assert.deepEqual(await cards(), []);
  await preview.click();
  assert.deepEqual(await cards(), [{
    title: "Eko Havredryck", description: "12,50 kr rabatt · Manuellt angiven. Kontrollera villkoren i originalet.",
    expires: "2026-07-15",
  }]);
  assert.equal(await product.isVisible(), false);
  await empty();
  await summary.click();
  await product.fill("Ägg 12-pack");
  await unit.selectOption("%");
  await summary.click();
  await empty();
  await summary.click();
  await product.fill("Banan");
  await page.clock.fastForward(590000);
  await amount.fill("20");
  await page.clock.fastForward(590000);
  assert.equal(await product.inputValue(), "Banan");
  await page.clock.fastForward(11000);
  await empty();
  await page.clock.setSystemTime(new Date("2026-07-15T21:59:55Z"));
  await product.fill("Mjölk 3 %");
  await amount.fill("10.5");
  await unit.selectOption("%");
  await date.fill("2026-07-15");
  await page.clock.fastForward(6000);
  await preview.click();
  assert.equal((await cards()).length, 1);
  await date.fill("2026-07-16");
  await amount.press("Enter");
  assert.deepEqual((await cards())[1], {
    title: "Mjölk 3 %", description: "10,5 % rabatt · Manuellt angiven. Kontrollera villkoren i originalet.",
    expires: "2026-07-16",
  });
  await empty();
  await summary.click();
  await product.fill("Päron");
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await empty();
  await product.fill("Äpple");
  assert.equal(await page.evaluate(() => window.timers.size), 1);
  const old = await page.locator("form").elementHandle();
  await page.evaluate(() => window.mount("en"));
  assert.deepEqual(await old.evaluate((form) => {
    form.querySelector("input").dispatchEvent(new Event("input", { bubbles: true }));
    return [form.querySelector("input").value, form.dispatchEvent(new Event("submit", { cancelable: true }))];
  }), ["", true]);
  await empty();
  await summary.click();
  await page.getByLabel("Product name").fill("Oat milk");
  await page.getByLabel("Discount", { exact: true }).fill("3.5");
  await page.getByLabel(/Valid through/).fill("2026-07-17");
  await page.getByRole("button", { name: "Preview discount" }).click();
  assert.deepEqual((await cards())[2], {
    title: "Oat milk", description: "SEK 3.50 off · Entered manually. Check the original terms.", expires: "2026-07-17",
  });
  await summary.click();
  await page.getByLabel("Product name").fill("Apples");
  await page.getByLabel("Discount", { exact: true }).fill("100");
  await page.getByLabel("Unit").selectOption("%");
  await page.getByLabel(/Valid through/).fill("2026-07-17");
  await page.getByRole("button", { name: "Preview discount" }).click();
  assert.deepEqual((await cards())[3], {
    title: "Apples", description: "100% off · Entered manually. Check the original terms.", expires: "2026-07-17",
  });
  await empty();
  assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length + document.cookie.length), 0);
  assert.deepEqual(failures, []);
});
