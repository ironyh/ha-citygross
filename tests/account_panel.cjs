// Headed browser, synthetic HA, and intercepted loopback responses only.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const { chromium } = require("playwright-core");

const script = join(__dirname, "../custom_components/citygross/account-panel.js");
const origin = "http://127.0.0.1:8123";
const bridge = "http://127.0.0.1:53127";
const key = "test".repeat(8);
const pair = "53127." + key;
const list = {
  state: "list", title: "Testveckan", items: [
    { name: "Ägg", quantity: "1", unit: "st", checked: false },
    { name: "Banan", quantity: "1,5", unit: "kg", checked: true },
    { name: "Te", quantity: "2", unit: "msk", checked: null },
  ],
};
const card = { title: "Havredryck", description: "10 % rabatt", expires: "2026-12-27" };
const offers = { state: "offers", offers: [card] };
const markup = `<!doctype html><meta charset="utf-8"><style>body{margin:0}</style>
  <citygross-account-panel></citygross-account-panel>
  <script type="module">
    import "/panel.js";
    const panel = document.querySelector("citygross-account-panel");
    panel.hass = window.demoHass = {user:{is_admin:true,id:"test"},language:"sv",
      states: {
        "todo.shopping": {state:"3", attributes:{friendly_name:"Hemlistan"}},
        "todo.spare": {state:"0", attributes:{friendly_name:"Övriga inköp"}},
        "todo.first": {state:"0", attributes:{friendly_name:"Veckan"}},
        "todo.second": {state:"1", attributes:{friendly_name:"Veckan"}},
        "todo.missing": {state:"unavailable"},
        "sensor.fake": {state:"2"},
      },
      callWS: async (message) => {
        window.queries ??= [];
        window.queries.push(message);
        if (window.deny) throw Error("secret error message");
        if (window.waiting) await new Promise(resolve => { window.release = resolve; });
        return {response:{
          "todo.shopping": {items:[
            {summary:"2 l Havredryck",status:"needs_action"},
            {summary:"Havredryck 10 %",status:"needs_action"},
            {summary:"Mjölk 0,5 %",status:"needs_action"},
            {summary:"Mjölk 3 %",status:"needs_action"},
            {summary:"Grädde",status:"needs_action"},
            {summary:"Havredryck Eko",status:"needs_action"},
            {summary:"3 st Havredryck",status:"completed"},
            {summary:"Dryck",status:"needs_action"},
            {summary:"Stängd uppgift",status:"completed"},
            {summary:"10 %",status:"needs_action"}
          ]},
          "todo.spare": {items:[]}
        }};
      },
      fetchWithAuth: async (url) => {
        if (url !== "/citygross-account/reader.zip") throw Error("Unexpected URL");
        return new Response("synthetic", {headers: {"Content-Type":"application/zip"}});
      }
    };
    panel.route = {prefix:"/citygross-account",path:""};
    document.addEventListener("hass-toggle-menu", () => document.title = "menu");
  </script>`;

test("manual City Gross panel reads never persist credentials or stale results", async (t) => {
  const source = readFileSync(script, "utf8");
  const browser = await chromium.launch({ headless: false, slowMo: 55 });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
    timezoneId: "America/New_York",
  });
  page.setDefaultTimeout(3000);
  const requests = [];
  const unexpected = [];
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.text().includes(key)) errors.push("Credential in console");
  });
  await page.clock.install({ time: new Date("2026-12-26T23:10:00Z") });
  let status = 200, response = list, hold, envelope, lifetime = 600000, closeStatus = 204;
  await page.route("**/*", async (route) => {
    const r = route.request();
    const url = new URL(r.url());
    if ([origin, "http://untrusted.test"].includes(url.origin)) {
      if (url.pathname === "/panel.js") {
        return route.fulfill({ contentType: "text/javascript", body: source });
      }
      if (url.pathname === "/citygross-account") {
        return route.fulfill({ contentType: "text/html", body: markup });
      }
    }
    if (url.origin !== bridge || !["/read", "/close"].includes(url.pathname) || url.search) {
      unexpected.push(url.pathname);
      return route.abort();
    }
    const headers = {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "authorization",
      "Access-Control-Expose-Headers": "X-Reader-Lifetime-Ms",
      "X-Reader-Lifetime-Ms": String(lifetime),
      "Access-Control-Allow-Methods": "POST",
    };
    if (r.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    requests.push({ path: url.pathname, method: r.method(), headers: await r.allHeaders(), body: r.postData() });
    if (url.pathname === "/close") {
      return closeStatus ? route.fulfill({ status: closeStatus, headers }) : route.abort();
    }
    if (hold) await hold;
    if (envelope) return route.fulfill({ status, headers, ...envelope });
    return route.fulfill({ status, headers, json: response });
  });
  const panel = page.locator("citygross-account-panel");
  const button = (name) => page.getByRole("button", { name, exact: true });
  const code = page.getByLabel("Kopplingskod", { exact: true });
  const visible = (text) => page.getByText(text, { exact: true }).waitFor();
  const absent = async (needle) => assert(!(await panel.locator("main").innerText()).includes(needle), needle);
  const connect = async () => {
    await code.fill(pair);
    await code.press("Enter");
  };
  const read = async (data, s = 200) => {
    response = data;
    status = s;
    await button("Läs igen").click();
    await page.waitForFunction(() => {
      const root = document.querySelector("citygross-account-panel").shadowRoot;
      return Array.from(root.querySelectorAll("button")).some((b) => !b.disabled && b.textContent === "Läs igen") ||
        root.querySelector("input");
    });
  };
  await page.goto(origin + "/citygross-account");
  await code.waitFor();
  await page.evaluate(() => { document.cookie = "fake=private; path=/"; });
  const download = page.waitForEvent("download");
  await button("Hämta läsaren").click();
  assert((await download).suggestedFilename().endsWith(".zip"));
  assert((await panel.locator("code").innerText()).includes("--ha-origin " + origin));
  await button("Meny").click();
  assert.equal(await page.title(), "menu");
  for (const invalid of ["123." + key, "65536." + key, pair + "/bad", "53127.short"]) {
    await code.fill(invalid);
    await code.press("Enter");
    assert.equal(requests.length, 0);
  }
  await connect();
  await visible(list.title);
  await visible("Status okänd");
  await visible("Banan");
  await visible("1,5 kg");
  await visible("2 msk");
  assert.equal(await panel.locator("select").count(), 0);
  await absent("Samma varunamn");
  await read({ ...list, items: [list.items[0], { ...list.items[0], checked: true }] });
  await page.getByText(/Samma varunamn syns/).waitFor();
  assert.equal(await panel.locator("li").count(), 2);
  await visible("Öppen");
  await visible("Avbockad");
  await read(list);
  await absent("Samma varunamn");
  assert.equal(await panel.locator("input").count(), 0);
  await absent(key);
  assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await read(offers);
  await visible(card.title);
  await visible(card.description);
  await absent(list.title);
  await read({ state: "no_visible_offers" });
  await page.getByText(/Kontot kan ändå ha rabatter/).waitFor();
  await absent(card.title);
  assert.equal(await panel.locator("select, article, [role=alert]").count(), 0);
  await read(offers);
  await visible(card.title);
  const selector = page.getByLabel("Inköpslista i Home Assistant");
  const compare = button("Jämför med öppna varor");
  assert.equal(await selector.locator("option").count(), 5);
  assert.deepEqual(await selector.locator("option").allTextContents(), [
    "Välj en HA-lista", "Hemlistan", "Övriga inköp", "Veckan · todo.first", "Veckan · todo.second",
  ]);
  assert.equal(await compare.isDisabled(), true);
  await panel.evaluate((el) => {
    window.demoHass.states["todo.first"].state = "unavailable";
    el.hass = window.demoHass;
  });
  await selector.selectOption("todo.first");
  await compare.click();
  await page.getByText(/Listan kunde inte läsas/).waitFor();
  await selector.selectOption("todo.shopping");
  assert.equal(await page.evaluate(() => window.queries), undefined);
  await compare.click();
  await visible("Liknande text i listan · 2 l Havredryck");
  await absent("Havredryck Eko");
  await absent("Havredryck 10 %");
  await absent("3 st Havredryck");
  assert.deepEqual(await page.evaluate(() => window.queries), [{
    type: "call_service", domain: "todo", service: "get_items",
    service_data: { status: ["needs_action"] }, target: { entity_id: "todo.shopping" },
    return_response: true,
  }]);
  await selector.selectOption("todo.spare");
  await absent("2 l Havredryck");
  await compare.click();
  await visible("Inga liknande varunamn hittades på de synliga korten.");
  await read({ state: "offers", offers: [{ ...card, title: "Mjölk 3,0 % fett", description: "Gäller ej grädde" }] });
  await selector.selectOption("todo.shopping");
  await compare.click();
  await visible("Liknande text i listan · Mjölk 3 %");
  await absent("Mjölk 0,5 %");
  await absent("Grädde");
  await page.evaluate(() => { window.deny = true; });
  await compare.click();
  await page.getByText(/Listan kunde inte läsas/).waitFor();
  await absent("secret error message");
  await page.evaluate(() => { window.deny = false; window.waiting = true; });
  await compare.click();
  await visible("Jämför öppna varor…");
  await read(list);
  await page.evaluate(() => { window.release(); window.waiting = false; });
  await visible(list.title);
  await absent("Mjölk 3 %");
  await read(offers);
  await visible(card.title);
  for (const bad of [
    { ...list, unexpected: true },
    { ...list, items: [] },
    { ...list, items: Array(201).fill(list.items[0]) },
    { ...list, items: [{ name: "Test", checked: "true" }] },
    { ...list, items: [{ ...list.items[0], code: "123456" }] },
    { ...list, items: [{ ...list.items[0], unit: "kod" }] },
    { ...list, items: [{ ...list.items[0], quantity: "123456" }] },
    { ...list, items: [{ ...list.items[0], quantity: ["1"] }] },
    { ...list, title: "www.example.com" },
    { ...list, title: "test@example.com" },
    { ...list, title: "Test\u202e123" },
    { ...offers, offers: [] },
    { state: "no_visible_offers", count: 0 },
    { ...offers, offers: Array(31).fill(card) },
    { ...offers, offers: [{ ...card, expires: "2026-12-26" }] },
    { ...offers, offers: [{ ...card, expires: "2027-02-29" }] },
    { ...offers, offers: [{ ...card, description: "Personlig kod" }] },
    { ...offers, offers: [{ ...card, description: "123456" }] },
    { ...offers, offers: [{ ...card, description: "https://example.com" }] },
    { ...offers, offers: [{ ...card, description: "<img src=/x>" }] },
    { state: "unavailable" },
  ]) {
    await read(bad);
    await absent(card.title);
    await absent("Ägg");
    assert.equal(await panel.locator("img").count(), 0);
    assert.equal(await panel.locator('[role="alert"]').count(), 1);
  }
  for (const s of [429, 503]) {
    await read(list);
    await visible(list.title);
    await read(list, s);
    await absent(list.title);
    await button("Läs igen").waitFor();
  }
  for (envelope of [
    { contentType: "application/jsonp", body: JSON.stringify(list) },
    { contentType: "application/json", body: " ".repeat(270000) + JSON.stringify(list) },
    { contentType: "application/json", body: "not JSON" },
  ]) {
    await read(list);
    await absent(list.title);
    assert.equal(await panel.locator('[role="alert"]').count(), 1);
  }
  envelope = undefined;
  await read(list, 403);
  await code.waitFor();
  assert.equal(await code.inputValue(), "");
  status = 200;
  response = offers;
  await page.clock.setSystemTime(new Date("2026-12-27T22:59:55Z"));
  await connect();
  await visible(card.title);
  await page.clock.fastForward(6000);
  await absent(card.title);
  await button("Koppla från").click();
  response = list;
  let release;
  hold = new Promise((resolve) => { release = resolve; });
  const slow = page.waitForRequest(bridge + "/read");
  await connect();
  await slow;
  await page.clock.fastForward(16000);
  await panel.locator('[role="alert"]').waitFor();
  release();
  hold = undefined;
  await absent(list.title);
  await read(list);
  await visible(list.title);
  await button("Koppla från").click();
  await code.fill(pair);
  await page.clock.fastForward(601000);
  assert.equal(await code.inputValue(), "");
  await connect();
  await visible(list.title);
  hold = new Promise((resolve) => { release = resolve; });
  const pending = page.waitForRequest(bridge + "/read");
  await button("Läs igen").click();
  await pending;
  await absent(list.title);
  const close = page.waitForRequest(bridge + "/close");
  await button("Koppla från").click();
  await close;
  release();
  hold = undefined;
  await code.waitFor();
  await absent(list.title);
  await connect();
  await visible(list.title);
  await page.clock.fastForward(601000);
  await code.waitFor();
  await absent(list.title);
  lifetime = 7000;
  await connect();
  await visible(list.title);
  await page.clock.fastForward(8000);
  await code.waitFor();
  await absent(list.title);
  lifetime = 600000;
  for (closeStatus of [503, 0]) {
    await connect();
    await visible(list.title);
    await button("Koppla från").click();
    await page.getByText(/Stäng läsaren med Ctrl\+C/).waitFor();
    await absent(list.title);
    assert.equal(await code.inputValue(), "");
  }
  closeStatus = 204;
  for (const leave of ["pagehide", "remove", "route"]) {
    await connect();
    await visible(list.title);
    const closed = page.waitForRequest(bridge + "/close");
    await panel.evaluate((el, reason) => {
      if (reason === "pagehide") window.dispatchEvent(new Event("pagehide"));
      if (reason === "remove") {
        el.remove();
        document.body.append(el);
      }
      if (reason === "route") el.route = { prefix: "/home", path: "" };
    }, leave);
    await closed;
    await code.waitFor();
    await absent(list.title);
  }
  await connect();
  await visible(list.title);
  await panel.evaluate((el) => { el.hass = { user: { is_admin: true, id: "other" }, language: "en" }; });
  await page.getByLabel("Pairing code", { exact: true }).waitFor();
  await absent(list.title);
  await panel.evaluate((el) => { el.hass = { user: { is_admin: false, id: "other" }, language: "en" }; });
  assert.equal(await panel.locator("input").count(), 0);
  await page.goto("http://untrusted.test/citygross-account");
  await button("Meny").waitFor();
  assert.equal(await panel.locator("input").count(), 0);
  for (const r of requests) {
    assert.equal(r.method, "POST");
    assert.equal(r.body, null);
    assert.equal(r.headers.authorization, "Bearer " + key);
    assert.equal(r.headers.cookie, undefined);
    assert.equal(r.headers.referer, undefined);
  }
  assert.deepEqual(unexpected, []);
  assert.deepEqual(errors, []);
});
