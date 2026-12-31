// Real custom elements and HA message shapes with isolated, synthetic stores.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const origin = "http://127.0.0.1:8123";
const script = join(__dirname, "../custom_components/citygross/shopping-card.js");
const config = { type: "custom:citygross-shopping-card", config_entry_id: "store1", list_entity: "todo.home" };
const coffee = {
  name: "Kaffe", brand: "Demorost", subtitle: "500 g", price: "2 för 89 kr",
  terms: "Max 1 köp per kvitto", member: true, online_only: false,
  valid_to: "2026-12-30", expires_at: "2026-12-31T00:00:00+01:00",
  pricing: { unit: "st", quantity: 2, total: 89, ordinary: 50, saving: 11,
    limit: 1, deposit: null, comparison: 89, comparison_unit: "kg" },
  fit: { pack: "exact", quantity: "short", requested: 1 },
};
const offer = {
  valid_until: "2026-12-30T00:00:00+01:00",
  store: "City Gross Provlunden", leaflet: "https://online.flippingbook.com/view/111/",
  matches: [
    { item: "1 st kaffe 500 g", offers: [coffee] },
    { item: "Provte", offers: [] },
  ],
};

async function dashboard(t) {
  const source = readFileSync(script, "utf8");
  const browser = await chromium.launch({ headless: false, slowMo: 55 });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: {width: 390, height: 844}, serviceWorkers: "block" });
  page.setDefaultTimeout(4000);
  const external = [], errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.clock.install({ time: new Date("2026-12-29T11:00:00Z") });
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin === origin && url.pathname === "/") {
      return route.fulfill({ contentType: "text/html", body: '<!doctype html><meta charset="utf-8"><style>body{margin:0}</style>' });
    }
    if (url.origin === origin && url.pathname === "/shopping-card.js") {
      return route.fulfill({ contentType: "text/javascript", body: source });
    }
    if (url.origin === origin && ["/account-panel.js", "/personal-offer.js"].includes(url.pathname)) {
      return route.fulfill({ contentType: "text/javascript",
        body: readFileSync(join(__dirname, "../custom_components/citygross", url.pathname.slice(1)), "utf8") });
    }
    external.push(url.hostname);
    return route.abort();
  });
  await page.goto(origin);
  await page.evaluate(async ({ config, offer }) => {
    await import("/shopping-card.js?v=1");
    await import("/shopping-card.js?v=2");
    window.answer = offer;
    window.calls = [];
    window.config = config;
    window.hass = {
      language: "sv", user: { id: "local-user" },
      states: { "todo.home": { state: "2", attributes: { friendly_name: "Helgens inköp" } } },
      callWS: async message => {
        window.calls.push(message);
        if (window.deny) throw Error("raw private error");
        const response = structuredClone(window.answer);
        if (window.pause) await new Promise(resolve => { window.resume = resolve; });
        return {response};
      },
    };
    window.card = document.createElement("citygross-shopping-card");
    card.setConfig(config);
    card.hass = hass;
    document.body.append(card);
  }, {config,offer});
  await page.getByText("1 st kaffe 500 g", { exact: true }).waitFor();
  t.after(() => {
    assert.deepEqual(external,[]);
    assert.deepEqual(errors,[]);
  });
  const text = () => page.evaluate(() => card.shadowRoot.textContent.replace(/\s+/g," "));
  const refresh = () => page.getByRole("button",{name:"Uppdatera"}).click();
  return {page, text, refresh};
}

test("the private shortcut suggests only the admin's list once and waits for confirmation", async (t) => {
  const { page } = await dashboard(t);
  const shortcut = page.getByRole("link", {name: "Personliga rabatter", exact: true});
  assert.equal(await shortcut.count(), 0);
  await page.evaluate(async () => {
    await import("/account-panel.js");
    window.openPanel = () => {
      const panel = document.createElement("citygross-account-panel");
      panel.hass = window.hass;
      document.body.replaceChildren(panel);
    };
    window.addEventListener("location-changed", () => {
      if (location.pathname === "/citygross-account") openPanel();
    });
    hass.user.is_admin = true;
    hass.states["todo.other"] = {state: "1", attributes: {friendly_name: "Testlista"}};
    card.hass = hass;
  });
  await shortcut.waitFor();
  await page.evaluate(() => {
    window.calls = [];
    hass.callWS = async (message) => {
      calls.push(message);
      return {response: {"todo.home": {items: [{summary:"2 st kaffe",status:"needs_action"}]}}};
    };
  });
  await shortcut.click();
  assert.equal(page.url(), origin + "/citygross-account");
  assert.deepEqual(await page.evaluate(() => [history.state, localStorage.length, sessionStorage.length]), [null, 0, 0]);
  await page.getByText("Förvald lista · Helgens inköp", {exact: true}).waitFor();
  const preview = async () => {
    await page.getByText("Jämför en egen rabatt", {exact: true}).click();
    await page.getByLabel("Varunamn", {exact: true}).fill("Kaffe");
    await page.getByLabel("Rabatt", {exact: true}).fill("5");
    await page.locator('[type="date"]').fill("2026-12-30");
    await page.getByRole("button", {name:"Visa rabatt"}).click();
  };
  await preview();
  const list = page.getByLabel("Inköpslista i Home Assistant");
  const compare = page.getByRole("button", {name:"Jämför med öppna varor"});
  assert.equal(await list.inputValue(), "todo.home");
  assert.deepEqual(await page.evaluate(() => calls), []);
  await compare.click();
  await page.getByText("Liknande text i listan · 2 st kaffe").waitFor();
  assert.deepEqual(await page.evaluate(() => calls), [{
    type:"call_service", domain:"todo", service:"get_items", service_data:{status:["needs_action"]},
    target:{entity_id:"todo.home"}, return_response:true,
  }]);
  await page.getByRole("button", {name:"Stäng och rensa"}).click();
  await preview();
  assert.equal(await list.inputValue(), "");
  assert.equal(await compare.isDisabled(), true);
});

test("the shortcut forgets its choice on a detour, user change, timeout or lost access", async t => {
  const {page} = await dashboard(t);
  const shortcut = page.getByRole("link", {name: "Personliga rabatter", exact: true});
  await page.evaluate(async () => {
    await import("/account-panel.js");
    window.start = () => {
      history.replaceState(null, "", "/");
      hass.user = {id:"local-user",is_admin:true};
      document.body.replaceChildren(card);
      card.hass = hass;
    };
    start();
  });
  const showPanel = async () => page.evaluate(() => {
    window.panel = document.createElement("citygross-account-panel");
    document.body.replaceChildren(panel);
    panel.hass = hass;
  });
  const hint = page.getByText(/^Förvald lista/);
  for (const step of ["detour", "user", "timeout", "access", "demoted", "valid"]) {
    await page.evaluate(() => start());
    await shortcut.click();
    if (step === "timeout") await page.clock.fastForward(16000);
    if (step === "user") await page.evaluate(() => { hass.user.id = "another"; });
    if (step === "demoted") await page.evaluate(() => { hass.user.is_admin = false; });
    if (step === "detour") await page.evaluate(() => {
      history.pushState(null, "", "/other");
      window.dispatchEvent(new CustomEvent("location-changed"));
      history.pushState(null, "", "/citygross-account");
    });
    await showPanel();
    if (step === "demoted") await page.evaluate(() => {
      hass.user.is_admin = true;
      panel.hass = hass;
    });
    if (step === "access") {
      assert.equal(await hint.count(), 1);
      await page.evaluate(() => {
        panel.hass = {...hass, states:{}};
        panel.hass = hass;
      });
    }
    assert.equal(await hint.count(), step === "valid" ? 1 : 0, step);
  }
  await page.evaluate(() => { hass.user.is_admin = false; panel.hass = hass; });
  assert.equal(await hint.count(), 0);
  assert.equal(await page.getByLabel("Kopplingskod").count(), 0);
  await page.evaluate(() => {document.body.replaceChildren(card); card.hass = hass;});
  await page.getByText("1 st kaffe 500 g", { exact: true }).waitFor();
  assert.equal(await shortcut.count(), 0);
});

test("the card shows a conditional total for the requested amount and explains the remainder and deposit", async t => {
  const {page, refresh} = await dashboard(t);
  await page.setViewportSize({width: 320, height: 800});
  await page.evaluate(() => {
    const dough = {name:"Pizzadeg med surdeg",subtitle:"350G",price:"14,95 kr/st",member:true,
      pricing:{unit:"st",quantity:1,total:14.95},fit:{pack:"exact",quantity:"enough",requested:2},
      row_cost:{total:29.90,deposit:0,regular:0,best:true,public_total:34}};
    answer.matches = [{item:"2 st pizzadeg 350 g",offers:[dough, {...dough,member:false,
      pricing:{unit:"st",quantity:2,total:34},price:"2 för 34 kr",
      row_cost:{total:34,deposit:0,regular:0,best:false}}]}];
  });
  await refresh();
  const summary = page.locator("summary");
  await summary.getByText("29,90 kr", {exact:true}).waitFor();
  await summary.getByText("för 2 st", {exact:true}).waitFor();
  await summary.getByText("PRIO", {exact:true}).waitFor();
  await summary.getByText("Lägst för samma vara", {exact:true}).waitFor();
  await summary.getByText("Utan PRIO 34 kr", {exact:true}).waitFor();
  await summary.press("Enter");
  const alternatives = page.locator("article");
  await alternatives.first().getByText("14,95 kr/st", {exact:true}).waitFor();
  await alternatives.first().getByText("4,10 kr lägre med PRIO för 2 st", {exact:true}).waitFor();
  await alternatives.last().getByText("34 kr", {exact:true}).waitFor();
  await alternatives.last().getByText("2 för 34 kr", {exact:true}).waitFor();
  assert.equal(await alternatives.last().getByText(/lägre med PRIO/).count(), 0);
  assert.equal(await alternatives.last().getByText("PRIO", {exact:true}).count(), 0);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.evaluate(() => {
    hass.language = "en";
    answer.matches = [{item:"3 st läsk 50 cl",offers:[{
      name:"Läsk",subtitle:"50 cl",price:"2 för 29 kr + pant",member:false,
      pricing:{unit:"st",quantity:2,total:29,limit:1,ordinary:17,deposit:2},
      fit:{pack:"exact",quantity:"enough",requested:3},
      row_cost:{total:52,deposit:6,regular:1,best:false},
    }]}];
    card.hass = hass;
  });
  await summary.getByText("52 kr", {exact:true}).waitFor();
  await summary.click();
  await alternatives.getByText(/1 item at regular price/).waitFor();
  await alternatives.getByText(/Includes 6 kr deposit/).waitFor();
  await alternatives.getByText(/Max 1 purchase per receipt/).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
});

test("the dashboard only compares the chosen store and list and qualifies bundle prices", async (t) => {
  const {page, text, refresh} = await dashboard(t);
  assert.equal(await page.evaluate(() => window.customCards.filter(c => c.type === "citygross-shopping-card").length), 1);
  assert.deepEqual(await page.evaluate(() => window.calls), [{
    type:"call_service", domain:"citygross", service:"match_list", return_response:true,
    service_data:{config_entry_id:"store1", list_entity:"todo.home"}
  }]);
  assert.match(await text(), /2 för 89 kr/);
  assert.match(await text(), /PRIO/);
  assert.match(await text(), /Kräver 2 st/);
  assert.doesNotMatch(await text(), /Spara 11/);
  assert.equal(await page.getByRole("link", {name:"Reklamblad"}).getAttribute("href"),offer.leaflet);
  await page.getByRole("button",{name:"Med erbjudande", exact:false}).click();
  assert.equal(await page.getByText("Provte", {exact:true}).count(),0);
  await page.getByRole("button",{name:"Alla",exact:false}).click();
  assert.equal(await page.getByText("Provte", {exact:true}).count(),1);
  await page.locator("summary").first().click();
  await page.getByText(/Max 1 köp/).waitFor();
  assert.match(await text(), /89 kr\/kg/);
  assert.equal(await page.getByRole("link",{name:"Öppna listan"}).getAttribute("href"),"/todo?entity_id=todo.home");
  assert.equal(await page.locator("article").getByText(/Kräver 2 st/).count(),0);
  assert.equal(await page.locator("article").getByText(/2 för 89 kr/).count(),0);
  await page.evaluate(() => {
    answer.store = "City Gross Provlunden";
    hass.states["todo.home"].attributes.friendly_name = answer.store + " Inköpslista";
    const row = answer.matches[0], product = row.offers[0];
    row.item = "3 st kaffe 500 g";
    product.subtitle = "500G DEMOROST";
    product.fit = {pack: "exact", quantity: "enough", requested: 3};
    row.offers.push({...product, price: "59 kr/st", member: false,
      pricing: {unit:"st", quantity:1, total:59, saving:null, ordinary:null},
      fit:{pack:"different", quantity:"enough", requested:3}});
    answer.leaflet = "https://online.flippingbook.com/view/111/?tracking=private";
    card.hass = hass;
  });
  assert.equal(await page.getByRole("heading",{name:"Inköpslista", exact:true}).count(),1);
  assert.match(await text(), /Spara 11 kr på 2 st/);
  assert.match(await text(), /Kaffe · 500 g DEMOROST/);
  assert.doesNotMatch(await text(), /Demorost · 500/);
  assert.equal(await page.getByRole("link",{name:"Reklamblad"}).count(),0);
  await page.locator("summary").press("Enter");
  await page.getByText("Annan förpackning").waitFor();
  await page.getByText(/1 st utanför erbjudandet/).waitFor();
  assert.equal(await page.locator("article").count(),2);
  // The actual additional variant stays visible, with its own terms.
  await page.getByText("59 kr/st").waitFor();
  for (const pack of ["unknown","different"]) {
    await page.evaluate(pack => {answer.matches[0].offers[0].fit.pack = pack;},pack);
    await refresh();
    assert.doesNotMatch(await text(),/Spara/);
  }
  await page.evaluate(() => {
    const first = answer.matches[0];
    first.item = "2,5 kg Potatis";
    first.offers = [{
      name: "Potatis", price: "19 kr/kg", terms:"Max 2 kg per kvitto",
      pricing:{unit:"kg",quantity:1,limit:2,saving:4,ordinary:23,total:19},
      fit:{pack:"unknown",quantity:"enough",requested:2.5},
    }];
  });
  await refresh();
  assert.match(await text(),/Spara 4 kr per kg/);
  assert.match(await text(),/0,5 kg utanför erbjudandet/);
  await page.evaluate(() => {
    const product = answer.matches[0].offers[0];
    product.pricing = {unit:"st",quantity:5,limit:1,saving:5,ordinary:11,total:50,deposit:2};
    product.price = "5 för 50 kr + pant";
    product.fit = {pack:"exact",quantity:"enough",requested:10};
  });
  await refresh();
  assert.match(await text(),/Pant 2 kr\/st/);
  assert.match(await text(),/Spara 5 kr på 5 st/);
  assert.match(await text(),/5 st utanför erbjudandet/);
  // User-controlled and external strings are displayed as text, even in details.
  await page.evaluate(() => {
    answer.matches[0].item = "<img src='/sensitive'>" + "R".repeat(215);
    answer.matches[0].offers[0].name = "<a href='https://invalid'>name</a>";
    answer.matches[0].offers[0].image = "https://invalid/picture.jpg";
  });
  await refresh();
  await page.setViewportSize({width:320,height:760});
  await page.locator("summary").click();
  assert.equal(await page.locator("img, a[href^='https:']").count(),0);
  assert.match(await text(),/sensitive/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true);
});

test("list changes, timeouts, permission loss and expiry cannot resurrect a previous comparison", async t => {
  const {page, text, refresh} = await dashboard(t);
  const calls = () => page.evaluate(() => window.calls.length);
  await page.evaluate(() => {
    card.hass = {...hass, states:{...hass.states, "sensor.other":{state:"42"}}};
    card.hass = hass;
  });
  assert.equal(await calls(),1);
  await page.evaluate(() => {
    window.pause = true;
    hass.states["todo.home"].last_updated = "later";
    card.hass = hass;
  });
  assert.equal(await calls(),2);
  assert.doesNotMatch(await text(), /kaffe/);
  await page.evaluate(() => {
    window.pause = false;
    hass.states["todo.home"].state = "unavailable";
    card.hass = hass;
    window.resume();
  });
  assert.match(await text(),/inte tillgänglig/);
  assert.doesNotMatch(await text(), /kaffe|Helgens inköp/);
  assert.equal(await calls(),2);
  await page.evaluate(() => {
    window.deny = true;
    hass.states["todo.home"].state = "1";
    card.hass = {...hass, user:{id:"other"}};
  });
  assert.match(await text(), /Kunde inte jämföra/);
  assert.doesNotMatch(await text(), /kaffe|Helgens inköp|private error/);
  await page.evaluate(() => {window.deny = false; window.pause = true;});
  await refresh();
  await page.clock.fastForward(16000);
  await page.evaluate(() => {window.pause = false; window.resume();});
  assert.match(await text(),/Kunde inte jämföra/);
  assert.doesNotMatch(await text(), /kaffe/);
  await page.evaluate(() => {answer.valid_until = new Date(Date.now()+5000).toISOString();});
  await refresh();
  assert.match(await text(),/kaffe/);
  await page.clock.fastForward(6000);
  assert.doesNotMatch(await text(),/kaffe|Reklamblad/);
  assert.match(await text(),/Kunde inte jämföra/);
  await page.evaluate(() => {
    answer.valid_until = new Date(Date.now()+3600000).toISOString();
    answer.matches = [];
  });
  await refresh();
  assert.match(await text(), /Inga öppna varor/);
  await page.evaluate(() => {
    answer.matches = [{item:"Banana",offers:[]}];
    card.hass = {...hass,language:"en"};
  });
  await page.getByRole("button",{name:/With offers/}).click();
  assert.match(await text(), /No suggestions/);
  await page.evaluate(() => {
    window.pause = true;
    card.hass = hass;
    card.remove();
    window.resume();
  });
  const before = await calls();
  await page.clock.fastForward(3700000);
  assert.equal(await calls(),before);
  assert.equal(await text(),"");
  assert.equal(await page.evaluate(() => localStorage.length+sessionStorage.length),0);
});

test("reconnect waits for fresh HA state before reading a list again", async t => {
  const {page, text} = await dashboard(t);
  const reconnect = () => page.evaluate(() => {
    card.hass = {...hass,connected:false};
    // HA briefly presents its old entity objects on a newly opened WebSocket.
    card.hass = {...hass,connected:true};
  });
  const calls = () => page.evaluate(() => window.calls.length);
  await reconnect();
  assert.equal(await calls(),1);
  assert.doesNotMatch(await text(),/kaffe/);
  await page.evaluate(() => {
    hass.states["todo.home"] = {...hass.states["todo.home"]};
    card.hass = {...hass,connected:true};
  });
  await page.clock.fastForward(300);
  assert.equal(await calls(),2);
  assert.match(await text(),/kaffe/);
  // HA may rebuild the dashboard just after delivering the new states.
  await reconnect();
  await page.evaluate(() => {
    hass.states["todo.home"] = {...hass.states["todo.home"]};
    card.hass = hass;
    card.remove();
    window.card = document.createElement("citygross-shopping-card");
    card.setConfig(config);
    card.hass = hass;
    document.body.append(card);
  });
  await page.clock.fastForward(300);
  assert.equal(await calls(),3);
  assert.match(await text(),/kaffe/);
  await reconnect();
  await page.clock.fastForward(5100);
  assert.equal(await calls(),4);
  assert.match(await text(),/kaffe/);
  await reconnect();
  await page.evaluate(() => {
    hass.states["todo.home"] = {state:"unavailable"};
    card.hass = {...hass,connected:true};
  });
  await page.clock.fastForward(5100);
  assert.equal(await calls(),4);
  assert.doesNotMatch(await text(),/kaffe/);
});

test("the selected store can lose and regain prices while the local list stays usable", async t => {
  const {page, text} = await dashboard(t);
  await page.evaluate(() => {
    const sensor = {platform:"citygross",translation_key:"offers"};
    hass.entities = {
      "sensor.other": {...sensor,entity_id:"sensor.other",device_id:"other"},
      "sensor.renamed": {...sensor,entity_id:"sensor.renamed",device_id:"chosen"},
    };
    hass.devices = { other:{config_entries:["another"]}, chosen:{config_entries:["store1"]} };
    hass.states["sensor.other"] = {state:"unavailable"};
    hass.states["sensor.renamed"] = {state:"212"};
    card.hass = hass;
  });
  assert.match(await text(),/kaffe/);
  const before = await page.evaluate(() => calls.length);
  await page.evaluate(() => {
    card.hass = {...hass,connected:false};
    card.hass = hass;
  });
  assert.equal(await page.evaluate(() => calls.length),before);
  await page.evaluate(() => {
    hass.states["sensor.renamed"] = {state:"unavailable"};
    card.hass = hass;
  });
  assert.match(await text(),/Priserna är tillfälligt otillgängliga/);
  assert.doesNotMatch(await text(), /kaffe|Reklamblad/);
  assert.equal(await page.getByRole("link",{name:"Öppna listan"}).getAttribute("href"),"/todo?entity_id=todo.home");
  assert.equal(await page.evaluate(() => calls.length), before);
  await page.evaluate(() => {
    hass.states["sensor.renamed"] = {state:"0"};
    answer.matches = [{item:"Banana",offers:[]}];
    card.hass = hass;
  });
  assert.match(await text(),/Banana/);
  assert.equal(await page.evaluate(() => calls.length), before + 1);
  await page.evaluate(() => {
    delete hass.states["sensor.renamed"];
    hass.entities = {};
    card.hass = hass;
  });
  assert.match(await text(),/Banana/);
});

test("the visual editor disambiguates names and never selects a list by default", async t => {
  const {page, text} = await dashboard(t);
  await page.evaluate(() => {
    const cls = customElements.get("citygross-shopping-card");
    const base = {type:config.type,...cls.getStubConfig(),grid_options:{columns:12}};
    card.setConfig(base);
    window.calls = [];
    window.editor = cls.getConfigElement();
    window.edits = [];
    document.addEventListener("config-changed",e=>edits.push(e.detail.config));
    window.getCalls = [];
    const store = {entry_id:"store1",title:"Store",domain:"citygross",state:"loaded"};
    const source = {
      ...hass,
      states: {...hass.states,"todo.work":hass.states["todo.home"],"todo.off":{state:"unavailable"},
        "todo.unknown":{state:"unknown"}, "sensor.other":{state:"1"}},
      callApi: async (method,path) => {
        getCalls.push([method,path]);
        return [store,{...store,entry_id:"store2"},{...store,state:"not_loaded"},
          {...store,domain:"other"},{...store,disabled_by:"user"}];
      },
    };
    editor.setConfig(base);
    editor.hass = source;
    editor.hass = source;
    document.body.append(editor);
  });
  assert.match(await text(), /Välj butik och inköpslista/);
  const store = page.getByRole("combobox",{name:"Butik"});
  const list = page.getByRole("combobox",{name:"Inköpslista"});
  assert.deepEqual(await store.locator("option").allTextContents(),["Välj…","Store · store1","Store · store2"]);
  assert.deepEqual(await list.locator("option").allTextContents(),["Välj…","Helgens inköp · todo.home","Helgens inköp · todo.work"]);
  assert.equal(await store.inputValue(),"");
  assert.equal(await list.inputValue(),"");
  await store.selectOption("store1");
  await list.selectOption("todo.home");
  assert.deepEqual(await page.evaluate(()=>getCalls),[["GET","config/config_entries/entry?domain=citygross"]]);
  assert.deepEqual(await page.evaluate(()=>calls),[]);
  assert.deepEqual(await page.evaluate(()=>edits.at(-1)),{...config,grid_options:{columns:12}});
  await page.evaluate(()=>card.setConfig(edits.at(-1)));
  assert.match(await text(),/kaffe/);
  await list.selectOption("");
  await page.evaluate(()=>card.setConfig(edits.at(-1)));
  assert.doesNotMatch(await text(),/kaffe/);
  assert.equal(await page.evaluate(()=>calls.length),1);
});
