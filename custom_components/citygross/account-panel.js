// Deliberate, one-view reads. Only the ZIP download uses HA authentication.
const translations = {
  sv: {
    menu: "Meny", title: "City Gross", intro: "Läs från appen",
    lead: "Se de varor eller personliga rabatter som syns i appen just nu. Du väljer själv när vyn ska läsas.",
    admin: "Bara administratörer i Home Assistant kan använda läsaren.",
    insecure: "Öppna Home Assistant med HTTPS eller via localhost på läsarens dator.",
    download: "Hämta läsaren", install: "Packa upp filen på samma dator som webbläsaren och Android-emulatorn.",
    run: "Kör kommandot i den uppackade mappen. Byt ut NAMN mot emulatorns namn.",
    avd: "NAMN", open: "Öppna en lista i City Gross-appen. För personliga rabatter, välj butik och dra nedåt på appens startsida för att uppdatera.",
    label: "Kopplingskod", hint: "Använd bara den tillfälliga koden från läsaren på datorn. Logga in hos City Gross i appen.",
    connect: "Läs öppen vy", read: "Läs igen", close: "Koppla från",
    closeError: "Vyn är rensad. Stäng läsaren med Ctrl+C i terminalen eftersom frånkopplingen inte kunde bekräftas.",
    privacy: "Bara synliga rader visas. Vyn kan vara ofullständig. Inget synkas med ditt konto. Anslutningen varar högst tio minuter.",
    downloadError: "Läsaren kunde inte hämtas. Kontrollera din behörighet i Home Assistant och försök igen.",
    invalid: "Kontrollera kopplingskoden. Kopiera hela koden från läsaren, inklusive punkten.",
    unavailable: "Vyn kunde inte läsas. Kontrollera att du är inloggad och har valt butik. Visa en öppen lista eller ett helt personligt rabattkort på startsidan och försök igen.",
    denied: "Läsaren avvisade anslutningen. Starta om läsaren och använd den nya kopplingskoden.",
    failed: "Ingen kontakt med läsaren. Kontrollera att den körs på den här datorn och att webbläsaren tillåter lokal åtkomst. Försök igen.",
    expired: "Anslutningen har gått ut. Starta läsaren på nytt för att läsa igen.",
    busy: "Läsaren är upptagen. Vänta ett ögonblick och försök igen.",
    loading: "Läser öppen vy…", last: "Senast läst", from: "Från appen", offers: "Personliga rabatter",
    checked: "Avbockad", openItem: "Öppen", unknown: "Status okänd", valid: "Giltig till",
    noVisible: "Inga personliga rabattkort syntes i den öppna vyn. Kontot kan ändå ha rabatter. Kontrollera butik och dra nedåt på appens startsida för att uppdatera. Välj sedan Läs igen.",
    repeated: "Samma varunamn syns som både öppet och avbockat. Om det ser fel ut, öppna listan på nytt i City Gross och välj Läs igen.",
    compare: "Jämför med öppna varor", choose: "Välj en HA-lista", listLabel: "Inköpslista i Home Assistant",
    compareHint: "Jämförelsen letar efter ord på rabattkorten. Kontrollera alltid sort, mängd och villkor i appen.",
    matches: "Liknande text i listan", noMatch: "Inga liknande varunamn hittades på de synliga korten.",
    compareError: "Listan kunde inte läsas. Kontrollera att den är tillgänglig och försök igen.",
    comparing: "Jämför öppna varor…",
    changed: "Datumet har ändrats. Läs igen för att se aktuella rabatter.",
  },
  en: {
    menu: "Menu", title: "City Gross", intro: "Read from the app",
    lead: "See the items or personal discounts currently visible in the app. You choose when to read the view.",
    admin: "Only Home Assistant administrators can use the reader.",
    insecure: "Open Home Assistant over HTTPS or via localhost on the computer running the reader.",
    download: "Download reader", install: "Extract the ZIP on the same computer as the browser and Android emulator.",
    run: "Run this command in the extracted folder. Replace NAME with the emulator name.",
    avd: "NAME", open: "Open a list in the City Gross app. For personal discounts, select your store and pull down on the app home screen to refresh.",
    label: "Pairing code", hint: "Use only the temporary code from the reader on your computer. Sign in to City Gross in the app.",
    connect: "Read open view", read: "Read again", close: "Disconnect",
    closeError: "View cleared. The reader did not confirm disconnection. Stop it with Ctrl+C in the terminal.",
    privacy: "Only visible rows are shown. The view may be incomplete. No account sync. The connection lasts up to ten minutes.",
    downloadError: "Could not download the reader. Check your Home Assistant privileges and try again.",
    invalid: "Check the pairing code. Copy the entire code from the reader including the period.",
    unavailable: "Could not read the view. Check that you are signed in and have chosen a store. Show an open list or an entire personal discount card on the home screen and try again.",
    denied: "The reader denied access. Restart it and use the new pairing code.",
    failed: "Cannot connect to the reader. Check that it is running on this computer and that the browser allows local access. Try again.",
    expired: "Connection expired. Restart the reader to read again.",
    busy: "The reader is busy. Wait a moment and try again.",
    loading: "Reading open view…", last: "Last read", from: "From the app", offers: "Personal discounts",
    checked: "Completed", openItem: "Open", unknown: "Status unknown", valid: "Valid through",
    noVisible: "No personal discount cards were visible in this view. Your account may still have offers. Check the store and pull down on the app home screen to refresh. Then select Read again.",
    repeated: "The same item name appears as both open and completed. If this looks wrong, reopen the list in City Gross and select Read again.",
    compare: "Compare open items", choose: "Choose an HA list", listLabel: "Home Assistant shopping list",
    compareHint: "Compare words on the cards. Check the variety, amount and conditions in the app.",
    matches: "Similar text in your list", noMatch: "No similar item names found on the visible cards.",
    compareError: "Couldn't read the list. Check that it is available and try again.",
    comparing: "Comparing open items…",
    changed: "The date has changed. Read again for current discounts.",
  },
};

const style = `
  :host { display:block; height:100%; overflow:auto; background:var(--primary-background-color,#f5f7f8);
    color:var(--primary-text-color,#202526); font:1rem/1.5 var(--paper-font-body1_-_font-family,Roboto,Arial,sans-serif); }
  * { box-sizing:border-box; }
  header { display:flex; align-items:center; min-height:56px; padding:4px 12px; gap:12px;
    background:var(--app-header-background-color,var(--primary-color,#0076a1));
    color:var(--app-header-text-color,#fff); }
  header button { font-size:22px; background:none; color:inherit; width:44px; padding:0; }
  h1 { font-size:20px; font-weight:500; margin:0; }
  main { max-width:680px; padding:clamp(16px,4vw,36px) 16px; margin:auto; overflow-wrap:anywhere; }
  section { background:var(--card-background-color,#fff); border:1px solid var(--divider-color,#d7e0e2);
    border-radius:var(--ha-card-border-radius,12px); padding:clamp(16px,4vw,26px); }
  h2 { font-size:1.55rem; margin:0 0 8px; line-height:1.25; text-wrap:balance; }
  h3 { margin:0; font-size:1.15rem; }
  p, ol, ul { margin:0; }
  ol { padding-left:1.4rem; margin:18px 0; }
  ol li { padding-left:4px; margin:12px 0; }
  ol li::marker { font-weight:600; }
  code { display:block; font-size:.88rem; background:var(--secondary-background-color,#eef4f7);
    padding:10px 12px; margin-top:8px; border-radius:6px; white-space:pre-wrap; }
  form { border-top:1px solid var(--divider-color,#d7e0e2); padding-top:16px; }
  button, input, select { min-height:44px; border-radius:8px; font:inherit; }
  button { background:var(--primary-color,#0076a1); color:var(--text-primary-color,#fff);
    padding:9px 18px; border:0; font-weight:500; cursor:pointer; }
  button.secondary { background:transparent; color:var(--primary-text-color,#202526);
    border:1px solid var(--divider-color,#c3d1d6); }
  ol button { display:block; margin-top:8px; }
  button:disabled { opacity:.65; cursor:progress; }
  button:hover:not(:disabled) { box-shadow:inset 0 0 0 100px #7772; }
  :focus-visible { outline:3px solid currentColor; outline-offset:3px; }
  label { display:block; font-weight:500; }
  input, select { display:block; width:100%; color:inherit; background:var(--card-background-color,#fff); margin:6px 0;
    border:1px solid var(--secondary-text-color,#52636a); padding:8px 12px; }
  input:focus-visible { outline-color:var(--primary-color,#0076a1); }
  small, footer, time { display:block; color:var(--secondary-text-color,#53656a); font-size:.91rem; }
  footer { margin:16px 6px 0; }
  form button { margin-top:16px; width:100%; }
  .actions { display:flex; flex-wrap:wrap; gap:10px; }
  [role=alert] { margin-top:14px; padding-inline-start:12px; border-inline-start:4px solid var(--error-color,#b9312b); }
  [role=status] { margin-top:16px; }
  ul { padding:0; list-style:none; margin-top:16px; }
  ul li { display:flex; flex-wrap:wrap; align-items:center; gap:8px 16px; justify-content:space-between;
    padding:12px 0; border-top:1px solid var(--divider-color,#d7e0e2); }
  li.done span { text-decoration:line-through; }
  li .amount { margin-inline-end:.5em; font-weight:500; white-space:nowrap; }
  article { border-top:1px solid var(--divider-color,#d7e0e2); margin-top:16px; padding-top:16px; }
  article p { margin:4px 0; }
  .compare { margin-top:20px; padding-top:14px; border-top:1px solid var(--divider-color,#d7e0e2); }
  .compare button { width:100%; margin-top:6px; }
  .compare button:disabled { cursor:default; }
  .compare small { margin-top:8px; }
  .similar { font-weight:500; margin:8px 0 0; }
`;

function node(tag, text, cls) {
  const item = document.createElement(tag);
  if (text) item.textContent = text;
  if (cls) item.className = cls;
  return item;
}

function button(label, handler, cls) {
  const item = node("button", label, cls);
  item.type = "button";
  item.addEventListener("click", handler);
  return item;
}

function shape(value, fields) {
  return value && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).length === fields.length && fields.every((k) => Object.hasOwn(value, k));
}

function safeText(value, max = 255) {
  return typeof value === "string" && value.trim().length > 0 && value.length <= max &&
    !/[\p{C}<>@]|(?:\p{Nd}[\s-]?){5}|\/\/|(?:https?|mailto|tel|sms|data|javascript):|(?:[\w-]+\.)+\p{L}{2,}\b/iu.test(value) &&
    !/\b(?:\w*(?:kod|code)(?:en)?|pin|lösenord|inlösen|voucher\s*(?:id|nbr))\b/iu.test(value);
}

const stockholm = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Stockholm", dateStyle: "short", timeStyle: "medium",
});

function validView(data, today) {
  if (shape(data, ["state"]) && data.state === "no_visible_offers") return true;
  if (shape(data, ["state", "title", "items"]) && data.state === "list") {
    return safeText(data.title) && Array.isArray(data.items) && data.items.length > 0 &&
      data.items.length <= 200 && data.items.every((item) =>
        shape(item, ["name", "quantity", "unit", "checked"]) && safeText(item.name) &&
        typeof item.quantity === "string" && /^\d{1,4}(?:,\d{1,3})?$/.test(item.quantity) &&
        typeof item.unit === "string" &&
        /^(?:st|stycken|kg|hg|g|l|liter|ml|dl|cl|msk|tsk|krm|pkt|fp|förp|påse|pack)$/iu.test(item.unit) &&
        (item.checked === null || typeof item.checked === "boolean"));
  }
  return shape(data, ["state", "offers"]) && data.state === "offers" &&
    Array.isArray(data.offers) && data.offers.length > 0 && data.offers.length <= 30 &&
    data.offers.every((card) => {
      if (!shape(card, ["title", "description", "expires"]) ||
          !safeText(card.title) || (card.description !== "" && !safeText(card.description, 512)) ||
          typeof card.expires !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(card.expires) ||
          card.expires < today) return false;
      const date = new Date(card.expires + "T00:00:00Z");
      return Number.isFinite(date.valueOf()) && date.toISOString().startsWith(card.expires);
    });
}

function availableList(id, state) {
  return /^todo\.[a-z0-9_]+$/.test(id) && state && !["unknown", "unavailable"].includes(state.state);
}

function words(value) {
  const tokens = value.normalize("NFC").toLocaleLowerCase("sv-SE").match(/\p{L}+|\d+(?:[.,]\d+)?/gu) || [];
  return tokens.filter((word, i) => !/^\d/.test(word) &&
    !(i && /^\d/.test(tokens[i - 1]) && /^(?:g|hg|kg|ml|cl|dl|l|liter|st|stycken|pkt|förp|x)$/.test(word)));
}

function percentages(value) {
  const found = value.matchAll(/(\d+(?:[.,]\d+)?)\s*%/g);
  return Array.from(found, ([, n]) => Number(n.replace(",", ".")));
}

function request(pair, operation, signal) {
  return fetch("http://127.0.0.1:" + pair.port + "/" + operation, {
    method: "POST", headers: { Authorization: "Bearer " + pair.key },
    redirect: "error", cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer",
    signal, keepalive: operation === "close",
  });
}

class CityGrossAccountPanel extends HTMLElement {
  #hass;
  #user;
  #lang;
  #route;
  #pair;
  #inFlight;
  #timer;
  #deadline;
  #dayTimer;
  #main;
  #section;

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.append(node("style", style));
  }

  get #t() { return translations[this.#lang || "en"]; }

  set hass(value) {
    const user = value?.user?.is_admin && value.user.id;
    const lang = value?.language?.startsWith("sv") ? "sv" : "en";
    this.#hass = value;
    if (user === this.#user && lang === this.#lang) {
      const selected = this.#section?.querySelector("select")?.value;
      if (selected && !availableList(selected, value?.states?.[selected])) {
        this.#section.querySelectorAll(".similar, .compare").forEach((el) => el.remove());
      }
      return;
    }
    this.#user = user;
    this.#lang = lang;
    this.#stop();
  }

  set route(value) {
    const path = (value?.prefix || "") + (value?.path || "");
    if (this.#route !== undefined && path !== this.#route) this.#stop();
    this.#route = path;
  }

  connectedCallback() {
    window.addEventListener("pagehide", this.#leave);
    window.addEventListener("location-changed", this.#checkLocation);
    window.addEventListener("popstate", this.#checkLocation);
    this.#render();
  }

  disconnectedCallback() {
    window.removeEventListener("pagehide", this.#leave);
    window.removeEventListener("location-changed", this.#checkLocation);
    window.removeEventListener("popstate", this.#checkLocation);
    this.#stop();
  }

  #leave = () => this.#stop();
  #checkLocation = () => {
    if (location.pathname.replace(/\/$/, "") !== "/citygross-account") this.#stop();
  };

  #stop(reason, revoke = true, manual = false) {
    clearTimeout(this.#timer);
    this.#timer = undefined;
    this.#deadline = undefined;
    clearTimeout(this.#dayTimer);
    this.#inFlight?.abort();
    this.#inFlight = undefined;
    const pair = this.#pair;
    this.#pair = undefined;
    this.#render();
    if (reason && this.isConnected) this.#message(reason);
    if (pair && revoke) {
      const section = this.#section;
      request(pair, "close", AbortSignal.timeout(4500))
        .then((response) => {
          if (response.status !== 204) throw Error();
        })
        .catch(() => {
          if (manual && this.isConnected && section === this.#section) this.#message(this.#t.closeError);
        });
    }
  }

  #render() {
    this.shadowRoot.querySelector("header")?.remove();
    this.#main?.remove();
    this.#main = this.#section = undefined;
    if (!this.isConnected) return;
    const t = this.#t;
    const header = node("header");
    const menu = button("☰", () => this.dispatchEvent(
      new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true })));
    menu.setAttribute("aria-label", t.menu);
    header.append(menu, node("h1", t.title));
    this.#main = node("main");
    this.#section = node("section");
    this.#main.append(this.#section, node("footer", t.privacy));
    this.shadowRoot.append(header, this.#main);
    if (!this.#user || !window.isSecureContext) {
      this.#section.append(node("p", this.#user ? t.insecure : t.admin));
      return;
    }
    if (this.#pair) {
      const actions = node("div", "", "actions");
      actions.append(button(t.read, () => this.#read()),
        button(t.close, () => this.#stop(undefined, true, true), "secondary"));
      this.#section.append(actions);
      return;
    }

    const steps = node("ol");
    const install = node("li", t.install);
    install.append(button(t.download, (e) => this.#download(e.currentTarget), "secondary"));
    const run = node("li", t.run);
    run.append(node("code", "python citygross_reader.py --ha-origin " + location.origin + " --avd " + t.avd));
    steps.append(install, run, node("li", t.open));

    const form = node("form");
    form.autocomplete = "off";
    const label = node("label", t.label);
    label.htmlFor = "pairing";
    const field = node("input");
    field.id = label.htmlFor;
    field.type = "password";
    field.autocomplete = "one-time-code";
    field.maxLength = 64;
    field.spellcheck = false;
    field.setAttribute("aria-describedby", "hint");
    const hint = node("small", t.hint);
    hint.id = "hint";
    // Expire the field too if a code was entered and never submitted.
    const expire = () => { this.#expireBy(Date.now() + 600000); };
    field.addEventListener("input", expire);
    form.append(label, field, hint, node("button", t.connect));
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const parts = /^([1-9]\d{3,4})\.([A-Za-z0-9_-]{32})$/.exec(field.value.trim());
      field.value = "";
      if (!parts || +parts[1] < 1024 || +parts[1] > 65535) {
        this.#message(t.invalid);
        field.focus();
        return;
      }
      this.#pair = { port: parts[1], key: parts[2] };
      expire();
      this.#render();
      this.#read();
    });
    this.#section.append(node("h2", t.intro), node("p", t.lead), steps, form);
  }

  #expireBy(time) {
    if (this.#deadline !== undefined && this.#deadline <= time) return;
    this.#deadline = time;
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.#stop(this.#t.expired), Math.max(0, time - Date.now()));
  }

  async #download(trigger) {
    const section = this.#section;
    trigger.disabled = true;
    try {
      const response = await this.#hass.fetchWithAuth("/citygross-account/reader.zip", {
        cache: "no-store", redirect: "error",
      });
      if (!response.ok || response.redirected) throw Error();
      const blob = await response.blob();
      if (section !== this.#section) return;
      const link = node("a");
      link.href = URL.createObjectURL(blob);
      link.download = "citygross-reader.zip";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      section.querySelector("[role=alert]")?.remove();
    } catch {
      if (section === this.#section) this.#message(this.#t.downloadError);
    } finally {
      trigger.disabled = false;
    }
  }

  #message(text, error = true) {
    this.#section.querySelector("[role]")?.remove();
    const message = node("div", text);
    message.setAttribute("role", error ? "alert" : "status");
    this.#section.append(message);
    return message;
  }

  #addComparison(output) {
    const lists = Object.entries(this.#hass.states || {}).filter(([id, state]) => availableList(id, state));
    if (!lists.length) return;
    const t = this.#t;
    const box = node("div", "", "compare");
    const label = node("label", t.listLabel);
    label.htmlFor = "ha-list";
    const select = node("select");
    select.id = label.htmlFor;
    select.add(new Option(t.choose, ""));
    const names = lists.map(([id, state]) => state.attributes?.friendly_name || id);
    const counts = new Map();
    for (const name of names) counts.set(name, (counts.get(name) || 0) + 1);
    lists.forEach(([id], index) => {
      const name = names[index];
      select.add(new Option(counts.get(name) > 1 ? name + " · " + id : name, id));
    });
    const note = node("small", t.compareHint);
    note.setAttribute("aria-live", "polite");
    const clear = () => output.querySelectorAll(".similar").forEach((el) => el.remove());
    const compare = button(t.compare, async () => {
      const id = select.value;
      clear();
      if (!availableList(id, this.#hass.states[id])) {
        note.textContent = t.compareError;
        return;
      }
      compare.disabled = select.disabled = true;
      note.textContent = t.comparing;
      try {
        // Only the chosen entity ID goes to HA. No coupon text leaves the browser.
        const result = await this.#hass.callWS({
          type: "call_service", domain: "todo", service: "get_items",
          service_data: { status: ["needs_action"] }, target: { entity_id: id }, return_response: true,
        });
        if (!box.isConnected || Date.now() >= this.#deadline) return;
        const rows = result?.response?.[id]?.items;
        if (!Array.isArray(rows) || !availableList(id, this.#hass.states[id])) throw Error();
        const open = rows.filter((item) => item?.status === "needs_action" && safeText(item.summary))
          .map(({ summary }) => ({ summary, terms: words(summary), variants: percentages(summary) }))
          .filter(({ terms }) => terms.length);
        let found = false;
        for (const article of output.querySelectorAll("article")) {
          const text = [article.querySelector("h3"), article.querySelector("p")]
            .map((field) => field.textContent.split(/\b(?:gäller\s+(?:ej|inte)|exkluderar|ej på)(?=\s|$)/iu)[0]).join(" ");
          const terms = new Set(words(text));
          const variants = new Set(percentages(text.replace(/\d+(?:[.,]\d+)?\s*%\s*(?:rabatt|på(?=\s|$))/giu, "")));
          const names = open.filter((item) => item.terms.every((word) => terms.has(word)) &&
            item.variants.every((n) => variants.has(n))).map((item) => item.summary);
          if (!names.length) continue;
          found = true;
          article.append(node("p", t.matches + " · " + [...new Set(names)].slice(0, 5).join(", "), "similar"));
        }
        note.textContent = found ? t.compareHint : t.noMatch;
      } catch {
        clear();
        note.textContent = t.compareError;
      } finally {
        compare.disabled = select.disabled = false;
      }
    }, "secondary");
    compare.disabled = true;
    select.addEventListener("change", () => {
      clear();
      compare.disabled = !select.value;
      note.textContent = t.compareHint;
    });
    box.append(label, select, compare, note);
    output.append(box);
  }

  async #read() {
    if (!this.#pair || this.#inFlight) return;
    const t = this.#t;
    const control = new AbortController();
    this.#inFlight = control;
    clearTimeout(this.#dayTimer);
    const refresh = this.#section.querySelector("button");
    refresh.disabled = true;
    this.#message(t.loading, false);
    const timer = setTimeout(() => control.abort(), 15000);
    const start = Date.now();
    try {
      const response = await request(this.#pair, "read", control.signal);
      if (this.#inFlight !== control) return;
      if (response.status === 403) return this.#stop(t.denied, false);
      const lifetime = Number(response.headers.get("X-Reader-Lifetime-Ms"));
      if (!Number.isInteger(lifetime) || lifetime > 600000 || start + lifetime <= Date.now()) {
        return this.#stop(t.expired);
      }
      this.#expireBy(start + lifetime);
      if (response.status === 429) return this.#message(t.busy);
      const size = Number(response.headers.get("content-length"));
      if (response.status !== 200 || !/^application\/json(?:;|$)/i.test(response.headers.get("content-type")) ||
          !Number.isInteger(size) || size < 1 || size > 256 * 1024) return this.#message(t.unavailable);
      const data = await response.json();
      if (this.#inFlight !== control) return;
      if (Date.now() >= this.#deadline) return this.#stop(t.expired);
      const now = new Date();
      const [today, clock] = stockholm.format(now).split(" ");
      if (!validView(data, today)) return this.#message(t.unavailable);
      const output = this.#message("", false);
      output.append(node("h2", data.state === "list" ? data.title : t.offers),
        node("time", t.last + " " + clock + " · " + t.from));
      if (data.state === "no_visible_offers") {
        output.append(node("p", t.noVisible));
        return;
      }
      if (data.state === "list") {
        // The app may briefly retain the previous row's name after moving a
        // checked item. Identical names are also valid, so preserve both rows.
        const open = new Set(data.items.filter((item) => item.checked === false).map((item) => item.name));
        if (data.items.some((item) => item.checked && open.has(item.name))) {
          output.append(node("p", t.repeated));
        }
        const items = node("ul");
        for (const { name, quantity, unit, checked } of data.items) {
          const li = node("li", "", checked ? "done" : "");
          const row = node("div");
          row.append(node("span", quantity + " " + unit, "amount"), node("span", name));
          li.append(row, node("small", checked === null ? t.unknown : checked ? t.checked : t.openItem));
          items.append(li);
        }
        output.append(items);
      } else {
        for (const { title, description, expires } of data.offers) {
          const article = node("article");
          article.append(node("h3", title), node("p", description), node("time", t.valid + " " + expires));
          output.append(article);
        }
        this.#addComparison(output);
        // Never carry a card past midnight in Sweden, regardless of browser time zone.
        if (clock.startsWith("23:5")) {
          const [, minute, second] = clock.split(":").map(Number);
          const left = ((60 - minute) * 60 - second) * 1000 - now.getMilliseconds();
          this.#dayTimer = setTimeout(() => this.#message(t.changed), left);
        }
      }
    } catch {
      if (this.#inFlight === control) this.#message(t.failed);
    } finally {
      clearTimeout(timer);
      if (this.#inFlight === control) {
        this.#inFlight = undefined;
        refresh.disabled = false;
      }
    }
  }
}

if (!customElements.get("citygross-account-panel")) {
  customElements.define("citygross-account-panel", CityGrossAccountPanel);
}
