// Read-only Lovelace card. Only the authenticated HA action reads list items.
const type = "citygross-shopping-card";
const copy = {
  sv: {
    title: "City Gross", store: "Butik", list: "Inköpslista", pick: "Välj…",
    setup: "Välj butik och inköpslista i kortets inställningar.",
    stores: "Kunde inte hämta butiker. Kontrollera att City Gross är konfigurerat och att du har behörighet.",
    refresh: "Uppdatera", loading: "Jämför öppna varor…",
    error: "Kunde inte jämföra. Kontrollera butiken, listan och din behörighet. Försök igen.",
    missing: "Listan är inte tillgänglig för dig just nu.",
    prices: "Priserna är tillfälligt otillgängliga. Du kan fortfarande använda listan.",
    all: "Alla", offers: "Med erbjudande", empty: "Inga öppna varor kvar.",
    none: "Inga förslag för de öppna varorna.", unmatched: "Ingen träff",
    check: "Beräknade webbpriser. Kontrollera sort, pris och villkor i butiken.",
    best: "Lägst för samma vara", for: "för", regular: "till ordinarie pris",
    public: "Utan PRIO", difference: "lägre med PRIO för",
    includes: "Varav", depositTotal: "i pant",
    open: "Öppna listan", leaflet: "Reklamblad", more: "alternativ", personal: "Personliga rabatter",
    save: "Spara", per: "per", on: "på", pieces: "st", requires: "Kräver", other: "Annan förpackning",
    ordinary: "Ord.", compare: "Jmf.", until: "Gäller t.o.m.", purchase: "köp",
    member: "PRIO", deposit: "Pant", remainder: "utanför erbjudandet",
    limit: "Max", receipt: "per kvitto",
  },
  en: {
    title: "City Gross", store: "Store", list: "Shopping list", pick: "Choose…",
    setup: "Choose a store and a shopping list in the card settings.",
    stores: "Unable to load stores. Check your City Gross setup and your permissions.",
    refresh: "Refresh", loading: "Comparing open items…",
    error: "Unable to compare. Check your store, list and permissions, then try again.",
    missing: "This list is currently unavailable to you.",
    prices: "Prices are temporarily unavailable. You can still use the list.",
    all: "All", offers: "With offers", empty: "No open items left.",
    none: "No suggestions for your open items.", unmatched: "No match",
    check: "Estimated web prices. Check the variety, price and terms in store.",
    best: "Lowest for this product", for: "for", regular: "at regular price",
    public: "Without PRIO", difference: "less with PRIO for",
    includes: "Includes", depositTotal: "deposit",
    open: "Open list", leaflet: "Leaflet", more: "more", personal: "Personal discounts",
    save: "Save", per: "per", on: "on", pieces: "pcs", requires: "Requires", other: "Different pack size",
    ordinary: "Reg.", compare: "Unit price", until: "Valid through", purchase: "purchases",
    member: "PRIO", deposit: "Deposit", remainder: "outside this offer",
    limit: "Max", receipt: "per receipt",
  },
};

const css = `
  :host { display:block; min-width:0; color:var(--primary-text-color,#202b27);
    --accent:color-mix(in srgb,var(--success-color,#156747) 50%,var(--primary-text-color,#202b27));
    font: max(15px,1rem)/1.4 var(--ha-font-family-body,Roboto,Arial,sans-serif); overflow-wrap:anywhere; }
  * { box-sizing:border-box; }
  ha-card { display:block; padding:16px; background:var(--ha-card-background,var(--card-background-color,#fff));
    border-radius:var(--ha-card-border-radius,16px); }
  header,.row,footer,nav,.line { display:flex; align-items:center; gap:10px; }
  header { margin-bottom:12px; }
  h2,p { margin:0; }
  h2 { font-size:1.23em; font-weight:600; line-height:1.25; }
  .grow { flex:1; min-width:0; }
  .basket,.tag { color:var(--accent); background:color-mix(in srgb,var(--success-color,#156747) 11%,transparent); }
  .basket { display:grid; place-items:center; width:42px; height:42px; border-radius:14px; flex:none; }
  small,.note,.muted { display:block; font-size:.9em; color:var(--secondary-text-color,#53645f); }
  .note { margin:12px 0 0; }
  small { margin-top:3px; }
  button,select,a,summary { font:inherit; color:inherit; cursor:pointer; }
  button,select,a { min-height:44px; }
  button { border:0; background:none; padding:0 10px; border-radius:12px; font-weight:500; }
  button:hover, summary:hover { background:color-mix(in srgb,currentColor 5%,transparent); }
  button:disabled { opacity:.55; cursor:progress; }
  :focus-visible { outline:3px solid var(--primary-color,#0c7584); outline-offset:2px; }
  nav { padding:3px; border-radius:15px; background:var(--secondary-background-color,#eff3f2); gap:2px; }
  nav button { flex:auto; font-size:.94em; padding:4px 6px; }
  button[aria-pressed=true] { background:var(--card-background-color,#fff); box-shadow:0 1px 3px #0002; }
  .row { padding:14px 0; min-height:56px; justify-content:space-between; }
  .row > * { min-width:0; }
  .row > :last-child { text-align:end; max-width:44%; }
  .line { gap:5px 8px; flex-wrap:wrap; }
  .tag { font-size:.85em; font-weight:600; border-radius:6px; padding:3px 7px; }
  .price { font-weight:600; font-variant-numeric:tabular-nums; }
  .badge { background:var(--secondary-background-color,#eff3f2); color:inherit; }
  .warn { color:var(--primary-text-color,#65481b); background:color-mix(in srgb,#ecae2c 19%,transparent); }
  .badges { margin-top:6px; }
  details,.plain,footer { border-bottom:1px solid var(--divider-color,#dfe6e2); }
  summary { list-style:none; }
  summary::-webkit-details-marker { display:none; }
  .arrow { --mdc-icon-size:18px; vertical-align:middle; }
  details[open] .arrow { transform:rotate(180deg); }
  article { padding:12px; margin-bottom:8px; border-radius:12px; background:var(--secondary-background-color,#eff3f2); }
  article .row { min-height:0; padding:0; align-items:start; }
  article small:not(:first-child) { margin:7px 0 0; }
  article small:first-child { margin:0; }
  footer { margin-top:6px; flex-wrap:wrap; justify-content:space-between; border:0; gap:0 12px; }
  a { display:inline-flex; align-items:center; color:color-mix(in srgb,var(--primary-color,#096660) 60%,var(--primary-text-color,#202b27));
    font-weight:500; text-decoration:none; }
  a:hover { text-decoration:underline; }
  label { display:block; margin-bottom:15px; }
  select { display:block; width:100%; min-width:0; margin-top:5px; border-radius:8px; padding:8px;
    background:var(--card-background-color,#fff); border:1px solid var(--secondary-text-color,#63746f); }
`;

function node(tag, text, cls) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (cls) el.className = cls;
  return el;
}
function icon(name, cls) {
  const el = node("ha-icon", "", cls);
  el.setAttribute("icon", "mdi:" + name);
  el.setAttribute("aria-hidden", "true");
  return el;
}
function lang(hass) { return hass?.language?.startsWith("sv") ? "sv" : "en"; }
function available(id, state) {
  return /^todo\.[a-z0-9_]+$/.test(id) && !!state && !["unknown", "unavailable"].includes(state.state);
}
function kr(value, t) {
  return value.toLocaleString(t === copy.sv ? "sv-SE" : "en-GB", {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2,
  }) + " kr";
}
const unit = (value, t) => value === "st" ? t.pieces : value;

function amount(value, kind, t) {
  const number = value.toLocaleString(t === copy.sv ? "sv-SE" : "en-GB", {maximumFractionDigits: 7});
  const label = kind === "st" && t === copy.en && value === 1 ? "item" : unit(kind, t);
  return number + " " + label;
}

function priceLabel(offer, t) {
  const price = node("div", "", "price");
  if (offer.row_cost) {
    price.append(node("span", kr(offer.row_cost.total, t)),
      node("small", t.for + " " + amount(offer.fit.requested, offer.pricing.unit, t)));
  } else price.textContent = offer.price;
  return price;
}

function badges(offer, t) {
  const el = node("div", "", "line badges");
  const add = (text, cls = "") => el.append(node("span", text, "tag " + cls));
  const { pricing: p, fit } = offer;
  if (offer.member) add(t.member, "badge");
  if (offer.row_cost?.best) add(t.best);
  if (fit?.pack === "different") add(t.other, "warn");
  if (fit?.quantity === "short" || (p?.quantity > 1 && fit?.quantity !== "enough")) {
    add(t.requires + " " + p.quantity + " " + t.pieces, "warn");
  } else if (offer.row_cost?.public_total) {
    add(t.public + " " + kr(offer.row_cost.public_total, t), "badge");
  } else if (p?.saving > 0 && p.ordinary > 0 && fit?.quantity === "enough" &&
      (fit.pack === "exact" || p.unit === "kg")) {
    // One complete bundle (or a kilogram), never a total for the whole row.
    const basis = p.quantity === 1 ? [t.per, unit(p.unit, t)] : [t.on, p.quantity, t.pieces];
    add([t.save, kr(p.saving, t), ...basis].join(" "));
  }
  return el;
}

function product(offer) {
  const subtitle = (offer.subtitle || "")
    .replace(/\bCA(?=\d)/g, "ca ")
    .replace(/(\d)(KG|G|ML|CL|DL|L)\b/g, (_, n, u) => n + " " + u.toLowerCase());
  const brand = offer.brand?.trim();
  const described = (offer.name + " " + subtitle).toLocaleLowerCase("sv-SE");
  const include = brand && !described.includes(brand.toLocaleLowerCase("sv-SE"));
  return [offer.name, include && brand, subtitle].filter(Boolean).join(" · ");
}

function detail(offer, t, index) {
  const article = node("article");
  if (index > 0) {
    const line = node("div", "", "row");
    line.append(node("strong", product(offer), "grow"), priceLabel(offer, t));
    article.append(line);
    const tags = badges(offer, t);
    if (tags.childElementCount) article.append(tags);
  }
  const p = offer.pricing;
  const cost = offer.row_cost;
  if (cost) article.append(node("strong", offer.price));
  if (cost?.public_total) {
    const difference = Math.round((cost.public_total - cost.total) * 100) / 100;
    article.append(node("small", [kr(difference, t), t.difference, amount(offer.fit.requested, p.unit, t)].join(" ")));
  }
  const prices = [];
  if (p?.ordinary) prices.push(t.ordinary + " " + kr(p.ordinary, t) + "/" + unit(p.unit, t));
  if (p?.comparison) prices.push(t.compare + " " + kr(p.comparison, t) + "/" + unit(p.comparison_unit, t));
  if (cost?.deposit) prices.push([t.includes, kr(cost.deposit, t), t.depositTotal].join(" "));
  else if (p?.deposit) prices.push(t.deposit + " " + kr(p.deposit, t) + "/" + t.pieces);
  if (prices.length) article.append(node("small", prices.join(" · ")));
  const conditions = [];
  if (p?.limit) {
    const kind = p.unit === "kg" ? "kg" : t === copy.en && p.limit === 1 ? "purchase" : t.purchase;
    conditions.push([t.limit, p.limit, kind, t.receipt].join(" "));
  }
  else if (offer.terms) conditions.push(offer.terms);
  if (cost?.regular) {
    conditions.push(amount(cost.regular, p.unit, t) + " " + t.regular);
  } else if (!cost && p && offer.fit?.quantity === "enough" && (p.unit === "kg" || offer.fit.pack === "exact")) {
    const requested = offer.fit.requested;
    const complete = p.unit === "kg" ? requested : Math.floor(requested / p.quantity);
    const covered = Math.min(complete, p.limit ?? Infinity) * p.quantity;
    if (covered < requested) {
      conditions.push(amount(requested - covered, p.unit, t) + " " + t.remainder);
    }
  }
  if (offer.valid_to) conditions.push(t.until + " " + offer.valid_to);
  if (conditions.length) article.append(node("small", conditions.join(" · ")));
  return article;
}

function row(match, t) {
  const [first] = match.offers;
  const label = node("div", "", "grow");
  label.append(node("strong", match.item));
  if (!first) {
    const plain = node("div", "", "row plain");
    plain.append(label, node("span", t.unmatched, "muted"));
    return plain;
  }
  label.append(node("small", product(first)));
  const tags = badges(first, t);
  if (tags.childElementCount) label.append(tags);
  const price = priceLabel(first, t);
  const extra = match.offers.length - 1;
  const more = node("small", extra ? "+" + extra + " " + t.more + " " : "");
  more.append(icon("chevron-down", "arrow"));
  price.append(more);
  const details = node("details");
  const summary = node("summary", "", "row");
  summary.append(label, price);
  details.append(summary, ...match.offers.map((offer, i) => detail(offer, t, i)));
  return details;
}

class ShoppingCard extends HTMLElement {
  static #pending;
  #hass;
  #config = {};
  #key;
  #timer;
  #request = 0;
  #filter = false;
  #result;
  #deadline = 0;
  #registry;
  #offline;

  static getConfigElement() { return document.createElement(type + "-editor"); }
  static getStubConfig() { return {}; }
  getCardSize() { return 5; }

  // Pass only a default for the comparison picker, never items or write targets.
  // Keep the entity out of the URL, history state and persistent storage.
  static takeComparisonList(userId) {
    const hint = this.#pending;
    hint?.clear();
    if (hint && hint.userId === userId && Date.now() < hint.until && !document.hidden) {
      return hint.list;
    }
  }

  #openPersonal(event) {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const h = this.#hass;
    const list = this.#config.list_entity;
    if (!this.isConnected || !h?.user?.is_admin || !h.user.id || !window.isSecureContext ||
        document.hidden || !available(list, h.states?.[list]) || h.connected === false ||
        h.connection?.connected === false) return;
    ShoppingCard.#pending?.clear();
    const events = new AbortController();
    const clear = () => {
      clearTimeout(timer);
      events.abort();
      ShoppingCard.#pending = undefined;
    };
    const timer = setTimeout(clear, 15000);
    const opts = {signal: events.signal};
    document.addEventListener("visibilitychange", clear, opts);
    window.addEventListener("pagehide", clear, opts);
    window.addEventListener("popstate", clear, opts);
    window.addEventListener("location-changed", () => {
      if (location.pathname !== "/citygross-account") clear();
    }, opts);
    ShoppingCard.#pending = {list, userId: h.user.id, until: Date.now() + 15000, clear};
    history.pushState(null, "", "/citygross-account");
    window.dispatchEvent(new CustomEvent("location-changed", {detail: {replace: false}}));
  }

  constructor() {
    super();
    this.attachShadow({mode: "open"});
  }

  setConfig(config) {
    this.#config = { config_entry_id: config.config_entry_id, list_entity: config.list_entity };
    this.#filter = false;
    this.#sync();
  }
  set hass(value) { this.#hass = value; this.#sync(); }

  connectedCallback() {
    document.addEventListener("visibilitychange", this.#wake);
    window.addEventListener("pageshow", this.#wake);
    this.#sync();
  }

  disconnectedCallback() {
    document.removeEventListener("visibilitychange", this.#wake);
    window.removeEventListener("pageshow", this.#wake);
    this.#key = undefined;
    this.#registry = undefined;
    this.#offline = undefined;
    this.#reset();
  }

  #wake = () => {
    if (!document.hidden && Date.now() >= this.#deadline) this.#sync(true);
  };

  #reset() {
    this.#request++;
    clearTimeout(this.#timer);
    this.#result = undefined;
    this.#deadline = Infinity;
    this.shadowRoot.replaceChildren();
  }

  #priceState(store) {
    const { entities, devices, states } = this.#hass || {};
    if (!store || !entities || !devices) return;
    // Resolve once per registry change. Sensor names are user editable and
    // a disabled sensor must not make the matching service inaccessible.
    const cached = this.#registry;
    if (cached?.store !== store || cached.entities !== entities || cached.devices !== devices) {
      const sensor = Object.values(entities).find(e =>
        e.platform === "citygross" && e.translation_key === "offers" &&
        devices[e.device_id]?.config_entries?.includes(store));
      this.#registry = { store, entities, devices, id: sensor?.entity_id };
    }
    return states?.[this.#registry.id];
  }

  #sync(force = false) {
    if (!this.isConnected) return;
    const { config_entry_id: store, list_entity: list } = this.#config;
    const h = this.#hass;
    const state = h?.states?.[list];
    const prices = this.#priceState(store);
    // On reconnect HA first reports connected with the previous entity objects.
    // Wait for the new state snapshot before calling the store service.
    const connected = h?.connected !== false && h?.connection?.connected !== false;
    const recovering = connected && !!this.#offline && !force;
    if (!connected) this.#offline = { state, prices };
    else if (force || this.#offline?.state !== state || this.#offline?.prices !== prices) {
      this.#offline = undefined;
    }
    const key = JSON.stringify([store, list, h?.user?.id, h?.user?.is_admin, lang(h), state?.state, state?.last_updated,
      state?.attributes?.friendly_name, connected, !!this.#offline, prices?.state, prices?.last_updated]);
    if (this.#key === key && !force) return;
    this.#key = key;
    this.#reset();
    const t = copy[lang(h)];
    if (!list || !store) return this.#render(t.setup);
    if (!h?.user?.id || !available(list, state) || !connected) return this.#render(t.missing);
    if (this.#offline) {
      // Some frontends reuse unchanged objects. A bounded fallback avoids
      // getting stuck and still goes through the normal permission check.
      this.#timer = setTimeout(() => this.#sync(true), 5000);
      return this.#render(t.loading, true);
    }
    if (["unavailable", "unknown"].includes(prices?.state)) return this.#render(t.prices);
    this.#render(t.loading, true);
    // Let HA replace the dashboard after a restart. Disconnect cancels this
    // timer so only the surviving card requests the list.
    const id = this.#request;
    if (recovering) this.#timer = setTimeout(() => this.#load(id), 200);
    else this.#load(id);
  }

  async #load(id) {
    const fail = (error) => {
      if (id !== this.#request) return;
      this.#reset();
      this.#render(copy[lang(this.#hass)].error);
      if (error?.code !== "unauthorized") this.#schedule(Date.now() + 60000);
    };
    this.#timer = setTimeout(fail, 15000);
    try {
      const {response} = await this.#hass.callWS({
        type: "call_service", domain: "citygross", service: "match_list",
        return_response: true, service_data: this.#config,
      });
      if (id !== this.#request) return;
      const until = Date.parse(response.valid_until);
      if (!(until > Date.now()) || !Array.isArray(response.matches)) throw Error();
      this.#result = response;
      this.#schedule(Math.min(until, Date.now() + 3600000));
      this.#render();
    } catch (error) { fail(error); }
  }

  #schedule(deadline) {
    clearTimeout(this.#timer);
    this.#deadline = deadline;
    this.#timer = setTimeout(() => {
      if (document.hidden) {
        this.#reset();
        this.#deadline = 0;
      } else {
        this.#sync(true);
      }
    }, Math.max(0, deadline - Date.now()));
  }

  #render(message, busy = false) {
    const h = this.#hass;
    const t = copy[lang(h)];
    const list = this.#config.list_entity;
    const card = node("ha-card");
    const header = node("header");
    const label = node("div", "", "grow");
    let name = this.#result && (h.states[list].attributes?.friendly_name || t.list);
    if (name?.startsWith(this.#result?.store + " ")) name = name.slice(this.#result.store.length + 1);
    label.append(node("h2", name || t.title));
    if (this.#result) label.append(node("small", this.#result.store));
    header.append(icon("basket-outline", "basket"), label);
    if (busy || message === t.error || this.#result) {
      const refresh = node("button");
      refresh.setAttribute("aria-label", t.refresh);
      refresh.title = t.refresh;
      refresh.disabled = busy;
      refresh.append(icon("refresh"));
      refresh.onclick = () => this.#sync(true);
      header.append(refresh);
    }
    card.append(header);
    if (message) {
      const p = node("p", message, "muted");
      p.setAttribute("role", "status");
      card.append(p);
    } else {
      this.#renderRows(card, t);
    }
    if (this.#result || message === t.prices) {
      const footer = node("footer");
      const open = node("a", t.open);
      open.href = "/todo?entity_id=" + encodeURIComponent(list);
      footer.append(open);
      if (h.user.is_admin && window.isSecureContext) {
        const personal = node("a", t.personal);
        personal.href = "/citygross-account";
        personal.onclick = (event) => this.#openPersonal(event);
        footer.append(personal);
      }
      if (/^https:\/\/online\.flippingbook\.com\/view\/[0-9]+\/?$/.test(this.#result?.leaflet)) {
        const leaflet = node("a", t.leaflet);
        leaflet.href = this.#result.leaflet;
        leaflet.target = "_blank";
        leaflet.rel = "noopener noreferrer";
        footer.append(leaflet);
      }
      card.append(footer);
    }
    this.shadowRoot.replaceChildren(node("style", css), card);
  }

  #renderRows(card, t) {
    const all = this.#result.matches;
    if (!all.length) return card.append(node("p", t.empty, "note"));
    const offers = all.filter(item => item.offers.length);
    const nav = node("nav");
    const rows = node("div");
    const draw = () => {
      for (const [i, button] of Array.from(nav.children).entries()) {
        button.setAttribute("aria-pressed", String(this.#filter === Boolean(i)));
      }
      const selected = this.#filter ? offers : all;
      rows.replaceChildren(...selected.map(match => row(match, t)));
      if (!selected.length) rows.append(node("p", t.none, "note"));
    };
    for (const [label, items] of [[t.all, all], [t.offers, offers]]) {
      const button = node("button", label + " (" + items.length + ")");
      button.onclick = () => { this.#filter = items === offers; draw(); };
      nav.append(button);
    }
    draw();
    card.append(nav, rows);
    if (offers.length) card.append(node("p", t.check, "note"));
  }
}

class ShoppingEditor extends HTMLElement {
  #hass;
  #config;
  #user;
  #stores;
  #pending;
  #lists;
  #key;

  constructor() {
    super();
    this.attachShadow({mode: "open"});
  }

  setConfig(config) { this.#config = { ...config }; this.#render(); }

  set hass(value) {
    this.#hass = value;
    const user = value?.user?.id;
    if (user !== this.#user) {
      this.#user = user;
      this.#stores = this.#pending = undefined;
    }
    const lists = Object.entries(value?.states || {}).filter(([id, state]) => available(id, state))
      .map(([id, state]) => [id, state.attributes?.friendly_name || id]);
    const key = JSON.stringify([user, lang(value), lists]);
    if (this.#key !== key) {
      this.#key = key;
      this.#lists = lists;
      this.#render();
    }
    if (user && !this.#pending && !this.#stores) this.#getStores();
  }

  async #getStores() {
    const id = this.#pending = {};
    let stores;
    try {
      const entries = await this.#hass.callApi("GET", "config/config_entries/entry?domain=citygross");
      stores = entries.filter(entry => entry.domain === "citygross" && entry.state === "loaded" && !entry.disabled_by)
        .map(entry => [entry.entry_id, entry.title]);
    } catch { stores = []; }
    if (this.#pending !== id) return;
    this.#stores = stores;
    this.#render();
  }

  #render() {
    if (!this.#config || !this.#hass) return;
    const t = copy[lang(this.#hass)];
    const field = (name, title, items) => {
      const label = node("label", title);
      const select = node("select");
      select.add(new Option(t.pick, ""));
      select.disabled = !items?.length;
      for (const [id, text] of items || []) {
        const duplicate = items.some(([other, value]) => other !== id && value === text);
        select.add(new Option(duplicate ? text + " · " + id : text, id));
      }
      select.value = this.#config[name] || "";
      select.onchange = () => {
        if (select.value) this.#config[name] = select.value;
        else delete this.#config[name];
        this.dispatchEvent(new CustomEvent("config-changed", {
          detail: { config: { ...this.#config } }, bubbles: true, composed: true,
        }));
      };
      label.append(select);
      return label;
    };
    this.shadowRoot.replaceChildren(node("style", css),
      field("config_entry_id", t.store, this.#stores),
      field("list_entity", t.list, this.#lists));
    if (this.#stores?.length === 0) this.shadowRoot.append(node("p", t.stores));
    if (!this.#lists?.length) this.shadowRoot.append(node("p", t.missing));
  }
}

if (!customElements.get(type + "-editor")) customElements.define(type + "-editor", ShoppingEditor);
if (!customElements.get(type)) customElements.define(type, ShoppingCard);
window.customCards ??= [];
if (!window.customCards.some(card => card.type === type)) {
  window.customCards.push({ type, name: "City Gross", description: "Inköpslista med erbjudanden · Shopping list with offers", preview: true });
}
