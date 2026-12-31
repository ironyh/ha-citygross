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
const entriesUrl = "config/config_entries/entry?domain=citygross";
const optionsUrl = "config/config_entries/options/flow";
const picking = {
  state: "list", title: "Privat rubrik", items: [
    ...list.items,
    { ...list.items[0] },
    { name: "Mjölk (eko)", quantity: "1,5", unit: "l", checked: false },
    { ...list.items[1], name: "BANAN", checked: false },
    { ...list.items[2], name: " TE ", checked: false },
    ...["geo:abcd", "Bröd (AB12_ST)", "✅ Tvål", "Ä".repeat(252)].map((name) => ({ ...list.items[0], name })),
  ],
};

function installOptionsApi({ entriesUrl, optionsUrl }) {
  const first = { domain: "citygross", entry_id: "one", title: "Test", state: "loaded", supports_options: true };
  const mock = window.copyMock = {
    calls: [], next: 0, stores: [
      first, { ...first, entry_id: "two" }, { ...first, entry_id: "other", domain: "other" },
      { ...first, entry_id: "off", disabled_by: "user" }, { ...first, entry_id: "bad", state: "setup_error" },
      { ...first, entry_id: "old", supports_options: false },
    ],
  };
  const handlers = new Map();
  window.demoHass.callApi = async (method, path, body) => {
    mock.calls.push({ method, path, body });
    const stage = method === "GET" ? "stores" : method === "DELETE" ? "delete" :
      path === optionsUrl ? "init" : body?.text ? "preview" : "confirm";
    if (mock.hold === stage) await new Promise((resolve) => { mock.release = resolve; });
    if (mock.fail === stage) throw Error("secret error message");
    if (stage === "stores" && path === entriesUrl) return mock.stores;
    if (stage === "init") {
      const flow_id = (++mock.next).toString(16).padStart(32, "0");
      handlers.set(flow_id, body.handler);
      return { type: "form", step_id: "init", handler: body.handler, flow_id, errors: {},
        data_schema: [{ name: "text" }], ...mock.init };
    }
    const flow_id = path.split("/").at(-1);
    const handler = handlers.get(flow_id);
    if (!handler) throw Error("Unknown flow");
    if (stage === "delete") return {};
    if (stage === "preview") {
      const count = String(body.text.split("\n").length);
      return { type: "form", step_id: "confirm", last_step: true, handler, flow_id,
        description_placeholders: { count, skipped: "0" }, ...mock.preview };
    }
    return { type: "create_entry", handler, flow_id, ...mock.confirm };
  };
}

async function checkCopies({ page, panel, button, visible, absent, read, connect, code }) {
  const configure = (patch) => page.evaluate((patch) => { Object.assign(window.copyMock, patch); }, patch);
  const calls = () => page.evaluate(() => window.copyMock.calls);
  const skip = () => button("Avbryt").click();
  const select = page.getByLabel("City Gross-lista i Home Assistant");
  const start = () => button("Kopiera öppna varor").click();
  const review = () => button("Granska urvalet").click();
  const preview = () => button("Förhandsgranska i Home Assistant").click();
  const submit = button("Lägg till · 1");
  const release = () => page.evaluate(() => {
    window.copyMock.hold = null;
    window.copyMock.release();
    delete window.copyMock.release;
  });
  const choose = async () => {
    await start();
    await select.selectOption("two");
    await page.getByLabel("Välj alla").check();
    await review();
  };
  const previewOne = async () => {
    await choose();
    await preview();
    await submit.waitFor();
  };
  await read(picking);
  await start();
  await select.waitFor();
  assert.deepEqual(await select.locator("option").allTextContents(), ["Välj butik", "Test · one", "Test · two"]);
  assert.deepEqual(await panel.locator(".copy li").allTextContents(), [
    "1 st Ägg · rad 1", "1 st Ägg · rad 4", "1,5 l Mjölk (eko)",
  ]);
  assert.equal(await button("Granska urvalet").isDisabled(), true);
  await page.getByLabel("Välj alla").check();
  await visible("Valda rader · 3");
  assert.equal(await button("Granska urvalet").isDisabled(), true);
  await select.selectOption("two");
  await page.getByLabel("1 st Ägg · rad 4").uncheck();
  await review();
  await visible("Till Test · two");
  await visible("Valda rader · 2");
  await page.getByText(/Ditt urval finns bara i webbläsaren/).waitFor();
  await button("Ändra urval").click();
  await page.getByLabel("1 st Ägg · rad 4").check();
  await review();
  assert.deepEqual(await calls(), [{ method: "GET", path: entriesUrl, body: undefined }]);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await configure({ preview: { description_placeholders: { count: "2", skipped: "1" } } });
  await preview();
  await visible("Nya rader · 2 — Överhoppade rader · 1");
  await absent("Ditt urval finns bara i webbläsaren");
  const own = optionsUrl + "/" + "1".padStart(32, "0");
  assert.deepEqual((await calls()).slice(1), [
    { method: "GET", path: entriesUrl, body: undefined },
    { method: "POST", path: optionsUrl, body: { handler: "two" } },
    { method: "POST", path: own, body: {
      text: "⬜ 1 st, Ägg (Ägg)\n⬜ 1 st, Ägg (Ägg)\n⬜ 1,5 l, Mjölk (eko) (Mjölk (eko))",
      include_completed: false, compare_only: false,
    } },
  ]);
  await skip();
  assert.deepEqual((await calls()).at(-1), { method: "DELETE", path: own, body: undefined });
  assert.equal(await panel.locator(".copy input").count(), 0);
  await choose();
  await preview();
  await button("Lägg till · 2").evaluate((el) => { el.click(); el.click(); });
  await visible("Tillagda rader · 2");
  const writes = async () => (await calls()).filter((call) => call.body && !Object.keys(call.body).length);
  assert.deepEqual(await writes(), [{ method: "POST", path: optionsUrl + "/" + "2".padStart(32, "0"), body: {} }]);
  await read(picking);
  await configure({ preview: { type: "abort", reason: "nothing_new" } });
  await choose();
  await preview();
  await visible("Alla valda rader finns redan. Inget har lagts till.");
  assert.equal((await writes()).length, 1);
  await read({ ...list, items: list.items.slice(1) });
  await visible("Det finns inga entydigt öppna varor att jämföra eller kopiera.");
  assert.equal(await button("Kopiera öppna varor").count(), 0);
  // The text limit applies to UTF-8 bytes including the echoed name.
  await read({ ...list, items: Array(100).fill({ ...list.items[0], name: "Å".repeat(200) }) });
  await start();
  await select.selectOption("two");
  await page.getByLabel("Välj alla").check();
  await visible("Urvalet är för stort. Välj färre varor.");
  assert.equal(await button("Granska urvalet").isDisabled(), true);
  await skip();
  await read(list);
  await choose();
  await page.evaluate(() => { window.copyMock.stores[1].state = "not_loaded"; });
  await preview();
  await page.getByText(/Listan har ändrats/).waitFor();
  assert.equal((await calls()).at(-1).method, "GET");
  await page.evaluate(() => { window.copyMock.stores[1].state = "loaded"; });
  await read(list);
  await configure({ preview: null, init: { handler: "someone_else" } });
  await choose();
  await preview();
  await page.getByText(/Förhandsgranskningen misslyckades/).waitFor();
  assert.equal((await calls()).at(-1).path, optionsUrl);
  await configure({ init: null, preview: { description_placeholders: { count: "2", skipped: "0" } } });
  await choose();
  await preview();
  await page.getByText(/Förhandsgranskningen misslyckades/).waitFor();
  assert.equal((await calls()).at(-1).method, "DELETE");
  await configure({ preview: null, hold: "init" });
  await choose();
  await preview();
  await page.waitForFunction(() => window.copyMock.release);
  await skip();
  await release();
  await page.waitForFunction(() => window.copyMock.calls.at(-1).method === "DELETE");
  assert.equal((await calls()).at(-2).path, optionsUrl);
  await configure({ hold: "preview" });
  await choose();
  await preview();
  await page.waitForFunction(() => window.copyMock.release);
  await read(list);
  await release();
  assert.equal((await calls()).at(-1).method, "DELETE");
  assert.equal(await submit.count(), 0);
  await previewOne();
  await read(offers);
  assert.equal((await calls()).at(-1).method, "DELETE");
  assert.equal(await button("Kopiera öppna varor").count(), 0);
  await read(list);
  await configure({ confirm: { type: "abort", reason: "changed" } });
  await previewOne();
  await submit.click();
  await page.getByText(/Listan har ändrats/).waitFor();
  await read(list);
  await configure({ confirm: null, fail: "confirm" });
  await previewOne();
  await submit.click();
  await page.getByText(/Kontrollera listan i Home Assistant innan/).waitFor();
  await absent("secret error message");
  assert.equal(await button("Kopiera öppna varor").count(), 0);
  assert.equal((await writes()).length, 3);
  await read(list);
  await configure({ fail: null, hold: "confirm" });
  await previewOne();
  await submit.click();
  await page.waitForFunction(() => window.copyMock.release);
  assert.equal(await button("Läs igen").isDisabled(), true);
  await page.clock.fastForward(21000);
  await page.getByText(/Kontrollera listan i Home Assistant innan/).waitFor();
  await release();
  await absent("Tillagda rader");
  assert.equal((await writes()).length, 4);
  await read(list);
  await previewOne();
  await page.clock.fastForward(601000);
  await code.waitFor();
  assert.equal((await calls()).at(-1).method, "DELETE");
  await connect();
  await previewOne();
  await panel.evaluate((el) => {
    el.hass = { ...window.demoHass, user: { is_admin: false, id: "test" } };
  });
  await absent("Ägg");
  assert.equal((await calls()).at(-1).method, "DELETE");
  assert.equal((await writes()).length, 4);
  assert(!JSON.stringify(await calls()).includes(key));
  assert(!JSON.stringify(await calls()).includes(picking.title));
  assert(!JSON.stringify(await calls()).includes(card.title));
  assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
  await panel.evaluate((el) => { el.hass = { ...window.demoHass, language: "en" }; });
  const english = page.getByLabel("Pairing code", { exact: true });
  assert.match(await panel.locator("ol").innerText(), /Inköpslistor.*Startsida/);
  await english.fill(pair);
  await english.press("Enter");
  await button("Copy open items").click();
  await page.getByLabel("City Gross list in Home Assistant").selectOption("one");
  await page.getByLabel("Select all").check();
  await button("Review selection").click();
  await button("Preview in Home Assistant").click();
  await visible("New rows · 1 — Skipped rows · 0");
  await button("Cancel").click();
  assert.equal((await calls()).at(-1).method, "DELETE");
  await panel.evaluate((el) => { el.hass = window.demoHass; });
  await connect();
  await visible(list.title);
}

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
            {summary:"1 fp Kanel",status:"needs_action"},
            {summary:"1 msk Kanel",status:"needs_action"},
            {summary:"1 påse Kanel",status:"needs_action"},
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

test("copying the reader command includes only the HA origin, never the entered pairing code", async t => {
  const browser = await chromium.launch({ headless: false, slowMo: 55 });
  t.after(() => browser.close());
  const page = await browser.newPage({viewport: {width:340,height:795}, serviceWorkers:"block"});
  page.setDefaultTimeout(2500);
  const unexpected = [];
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin === origin && url.pathname === "/citygross-account") {
      return route.fulfill({ contentType:"text/html", body:markup });
    }
    if (url.origin === origin && ["/panel.js","/personal-offer.js"].includes(url.pathname)) {
      const file = url.pathname === "/panel.js" ? script : join(__dirname, "../custom_components/citygross/personal-offer.js");
      return route.fulfill({contentType:"text/javascript", body:readFileSync(file, "utf8")});
    }
    unexpected.push(url.pathname);
    return route.abort();
  });
  await page.addInitScript(() => {
    window.writes = [];
    Object.defineProperty(navigator, "clipboard", {value: {writeText: async value => {
      if (window.denied) throw Error("not allowed");
      writes.push(value);
    }}});
  });
  await page.goto(origin + "/citygross-account?example=ignored#private");
  await page.getByLabel("Kopplingskod", {exact:true}).fill(pair);
  const copy = page.getByRole("button", {name:"Kopiera kommando", exact:true});
  await copy.click();
  await page.getByText("Kommandot kopierat.", {exact:true}).waitFor();
  assert.deepEqual(await page.evaluate(() => writes), ['python citygross_reader.py --ha-origin "' + origin + '"']);
  await page.evaluate(() => { window.denied = true; });
  await copy.click();
  await page.getByText(/Markera och kopiera kommandot/).waitFor();
  assert.equal(await page.locator("code").innerText(), await page.evaluate(() => writes[0]));
  assert.deepEqual(unexpected, []);
});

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
      if (url.pathname === "/personal-offer.js") {
        return route.fulfill({ contentType: "text/javascript",
          body: readFileSync(join(__dirname, "../custom_components/citygross/personal-offer.js"), "utf8") });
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
  assert.match(await panel.locator("ol").innerText(), /Inköpslistor.*Startsida/);
  await page.evaluate(installOptionsApi, { entriesUrl, optionsUrl });
  const manual = async (date) => {
    await page.getByText("Jämför en egen rabatt", {exact: true}).click();
    await page.getByLabel("Varunamn", {exact: true}).fill("Havredryck");
    await page.getByLabel("Rabatt", {exact: true}).fill("10");
    await page.getByRole("combobox", { name: "Enhet" }).selectOption("%");
    await panel.locator('[type="date"]').fill(date);
    await button("Visa rabatt").click();
    await page.getByText(/10 % rabatt · Manuellt angiven/).waitFor();
    assert.equal(await code.count(), 0);
  };
  await manual("2026-12-27");
  await page.getByLabel("Inköpslista i Home Assistant").selectOption("todo.shopping");
  await button("Jämför med öppna varor").click();
  await visible("Liknande text i listan · 2 l Havredryck");
  await absent("Havredryck 10 %");
  assert.equal(requests.length, 0);
  assert.deepEqual(await page.evaluate(() => window.queries), [{
    type: "call_service", domain: "todo", service: "get_items",
    service_data: { status: ["needs_action"] }, target: { entity_id: "todo.shopping" },
    return_response: true,
  }]);
  await page.evaluate(() => { delete window.queries; });
  await button("Stäng och rensa").click();
  await absent("Havredryck");
  await manual("2026-12-27");
  await page.clock.fastForward(601000);
  await absent("Havredryck");
  await code.waitFor();
  await manual("2026-12-27");
  await panel.evaluate(el => { el.hass = { ...window.demoHass, user: {is_admin: true, id: "another"} }; });
  await absent("Havredryck");
  await panel.evaluate(el => { el.hass = window.demoHass; });
  assert.deepEqual(await page.evaluate(() => window.copyMock.calls), []);
  assert.equal(requests.length, 0);
  await page.evaluate(() => { document.cookie = "fake=private; path=/"; });
  const download = page.waitForEvent("download");
  await button("Hämta läsaren").click();
  assert((await download).suggestedFilename().endsWith(".zip"));
  assert.equal(await panel.locator("code").innerText(), 'python citygross_reader.py --ha-origin "' + origin + '"');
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
  assert.deepEqual(await page.evaluate(() => window.copyMock.calls), []);
  // Two explicit reads. No list is copied and no HA request powers this comparison.
  const chooseApp = button("Jämför med appens rabatter");
  const confirmApp = page.getByLabel("Jag har kontrollerat att kontot och butiken är samma.");
  const readCards = button("Läs rabatter och jämför");
  const startApp = async () => {
    const before = requests.length;
    await chooseApp.click();
    assert(await readCards.isDisabled());
    assert.match(await panel.locator(".app-step").innerText(), /Startsida/);
    await confirmApp.check();
    assert.equal(requests.length, before);
    await absent(list.title);
    await absent("Avbockad");
  };
  const groceries = { ...list, items: [
    { ...list.items[0], name: "Ägg Eko" },
    { ...list.items[0], name: "  A\u0308GG   EKO  ", checked: true },
    { ...list.items[0], name: "Te" }, list.items[2],
    list.items[1],
    ...[1, 1, 2].map(n => ({ ...list.items[0], name: "Havredryck", quantity: String(n), unit: "l" })),
    { ...list.items[0], name: "Mjölk 3 %" },
    { ...list.items[0], name: "Grädde" },
  ] };
  await read(groceries);
  await page.getByText(/Samma varunamn syns/).waitFor();
  await startApp();
  await visible("Öppna rader i jämförelsen · 5");
  await absent("Ägg Eko");
  const countBefore = requests.length;
  response = { state: "offers", offers: [
    { ...card, description: "Gäller ej grädde" },
    { ...card, title: "Ägg Eko, Te och Banan" },
    { ...card, title: "Mjölk", description: "3 % rabatt" },
  ] };
  await readCards.click();
  await visible("Liknande text i applistan · 1 l Havredryck, 1 l Havredryck, 2 l Havredryck");
  assert.equal(await panel.locator(".similar").count(), 1);
  assert.equal(await panel.getByText("Ingen liknande öppen vara i applistan.", { exact: true }).count(), 2);
  assert.equal(requests.length, countBefore + 1);
  assert.equal(await page.evaluate(() => window.queries), undefined);
  assert.deepEqual(await page.evaluate(() => window.copyMock.calls), []);
  assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
  await absent(list.title);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await button("Rensa jämförelsen").click();
  await absent(card.title);
  await read(list);
  await startApp();
  await button("Avbryt och rensa").click();
  await absent(list.title);
  await read(offers);
  assert.equal(await panel.locator(".similar").count(), 0);
  await read(list);
  await startApp();
  response = { ...list, title: "Fel lista" };
  await readCards.click();
  await page.getByText(/Visa appens personliga rabatter/).waitFor();
  await absent("Fel lista");
  await read(list);
  await startApp();
  response = {state: "list_overview"};
  await readCards.click();
  await page.getByText(/Visa appens personliga rabatter/).waitFor();
  await page.getByText(/Jämförelsen är rensad. Börja om med applistan/).waitFor();
  await absent(list.title);
  await read(list);
  await startApp();
  response = { state: "no_visible_offers" };
  await readCards.click();
  await page.getByText(/Kontot kan ändå ha rabatter/).waitFor();
  await page.getByText(/Jämförelsen är rensad. Börja om med applistan/).waitFor();
  await absent("Välj sedan Läs igen");
  await absent(list.title);
  await absent("Ägg");
  await read(groceries);
  await startApp();
  await page.clock.fastForward(181000);
  await page.getByText(/Läs applistan igen/).waitFor();
  assert.equal(await readCards.count(), 0);
  await read({ ...list, items: [list.items[0], { ...list.items[0], name: "ÄGG", checked: null }] });
  assert.equal(await chooseApp.count(), 0);
  const pendingCards = async () => {
    let finish;
    hold = new Promise((resolve) => { finish = resolve; });
    response = offers;
    const sent = page.waitForRequest(bridge + "/read");
    await readCards.click();
    await sent;
    return () => { finish(); hold = undefined; };
  };
  // Cancelling, expiration and an access change win over a late card response.
  await read(groceries);
  await startApp();
  const cancelRead = await pendingCards();
  await button("Avbryt och rensa").click();
  cancelRead();
  await visible("Jämförelsen är rensad.");
  await absent(card.title);
  await read(groceries);
  await startApp();
  await page.clock.fastForward(173000);
  const expireRead = await pendingCards();
  await page.clock.fastForward(8000);
  expireRead();
  await page.getByText(/Läs applistan igen/).waitFor();
  await absent(card.title);
  await read(groceries);
  await startApp();
  const revoked = await pendingCards();
  await page.evaluate(() => { window.demoHass.user.is_admin = false; });
  revoked();
  await page.getByText(/Bara administratörer/).waitFor();
  await absent(card.title);
  await panel.evaluate((el) => {
    window.demoHass.user.is_admin = true;
    el.hass = window.demoHass;
  });
  response = groceries;
  await connect();
  await startApp();
  const hidden = await pendingCards();
  const disconnect = page.waitForRequest(bridge + "/close");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
    delete document.hidden;
  });
  await disconnect;
  hidden();
  await code.waitFor();
  await absent(card.title);
  response = list;
  await connect();
  await startApp();
  response = { ...offers, offers: [{ ...card, expires: "2026-12-26" }] };
  await readCards.click();
  await panel.locator('[role="alert"]').waitFor();
  await page.getByText(/Jämförelsen är rensad. Börja om med applistan/).waitFor();
  await absent(list.title);
  await absent(card.title);
  assert.equal(await button("Läs igen").isVisible(), true);
  assert.deepEqual(await page.evaluate(() => window.copyMock.calls), []);
  assert.equal(await page.evaluate(() => window.queries), undefined);
  await read(list);
  await checkCopies({ page, panel, button, visible, absent, read, connect, code });
  await read(offers);
  await visible(card.title);
  await visible(card.description);
  await absent(list.title);
  await read({ state: "list_overview" });
  await visible("Inköpslistor");
  await page.getByText(/Inga listor syns i den öppna vyn/).waitFor();
  await page.getByText(/Använder du bara en HA-lista/).waitFor();
  assert.equal(await panel.locator("select, article, [role=alert], .copy").count(), 0);
  await absent(card.title);
  await absent("0 listor");
  await read({ state: "no_visible_offers" });
  await page.getByText(/Kontot kan ändå ha rabatter/).waitFor();
  await page.getByText(/Välj sedan Läs igen/).waitFor();
  await absent("Börja om med applistan");
  await absent(card.title);
  assert.equal(await panel.locator("select, article, [role=alert]").count(), 0);
  await read({state:"offers",offers:[card, {...card, title:"Potatis"}]});
  await visible(card.title);
  const missing = "Ingen liknande öppen vara i HA-listan.";
  await absent(missing);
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
  await visible(missing);
  assert.equal(await panel.locator("article").last().getByText(missing, {exact:true}).count(), 1);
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
  await absent(missing);
  await compare.click();
  await visible("Inga liknande varunamn hittades på de synliga korten.");
  await absent(missing);
  await read({ state: "offers", offers: [{ ...card, title: "Kanel" }] });
  await selector.selectOption("todo.shopping");
  await compare.click();
  await visible("Liknande text i listan · 1 fp Kanel, 1 msk Kanel, 1 påse Kanel");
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
    { state: "list_overview", count: 0 },
    { state: "list_overview", title: "Hidden title" },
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
    if (s === 503) {
      // Both the store campaign tab and the list overview are unsupported views.
      assert.match(await panel.getByRole("alert").innerText(), /Inköpslistor.*Startsida.*Erbjudanden/);
    }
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
  await manual("2026-12-27");
  await page.clock.fastForward(6000);
  await absent("Havredryck");
  await code.waitFor();
  await page.clock.setSystemTime(new Date("2026-12-27T22:59:55Z"));
  response = groceries;
  await connect();
  await startApp();
  response = offers;
  await readCards.click();
  await visible("Jämförelse med applistan · Beta");
  await page.clock.fastForward(6000);
  await absent(card.title);
  await absent("Jämförelse med applistan");
  await button("Koppla från").click();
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
