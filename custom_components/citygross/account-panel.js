// Each read is manual. Comparing two views stays local. Copying to HA is separate.
import { personalOffer } from "./personal-offer.js";

const translations = {
  sv: {
    menu: "Meny", title: "City Gross", intro: "Läs från appen", preferred: "Förvald lista",
    manual: "Egen rabatt", clear: "Stäng och rensa",
    manualHint: "Jämför varunamnet med din lista. Kontrollera sort, mängd och villkor i originalet.",
    manualEnd: "Uppgifterna har rensats. Ange rabatten på nytt om du vill fortsätta.",
    otherChannels: "En rabatt kan också komma via sms, brev eller mejl.", terms: "City Gross kupongvillkor",
    lead: "Se de varor eller personliga rabatter som syns i appen just nu. Du väljer själv när vyn ska läsas.",
    admin: "Bara administratörer i Home Assistant kan använda läsaren.",
    insecure: "Öppna Home Assistant med HTTPS eller via localhost på läsarens dator.",
    download: "Hämta läsaren", install: "Packa upp den senaste läsaren på samma dator som webbläsaren och Android-emulatorn.",
    run: "Ha bara din City Gross-emulator igång. Kör kommandot i den uppackade mappen.",
    confirm: "Kontrollera emulatorns namn och HA-adressen i terminalen. Skriv ja och tryck på Retur om båda stämmer.",
    command: "Kopiera kommando", copied: "Kommandot kopierat.",
    copyFailed: "Markera och kopiera kommandot själv. Webbläsaren tillät inte kopiering.",
    badOrigin: "Kommandot kräver en vanlig HTTPS-adress eller localhost.",
    open: "Öppna en lista under Inköpslistor så att varorna syns. För personliga rabatter, välj Startsida längst ned till vänster i appen. Kontrollera butik och dra nedåt för att uppdatera.",
    label: "Kopplingskod", hint: "Använd bara den tillfälliga koden från läsaren på datorn. Logga in hos City Gross i appen.",
    connect: "Läs öppen vy", read: "Läs igen", close: "Koppla från",
    closeError: "Vyn är rensad. Stäng läsaren med Ctrl+C i terminalen eftersom frånkopplingen inte kunde bekräftas.",
    privacy: "Bara synliga rader visas. Vyn kan vara ofullständig. Inget synkas med ditt konto. Anslutningen varar högst tio minuter.",
    downloadError: "Läsaren kunde inte hämtas. Kontrollera din behörighet i Home Assistant och försök igen.",
    invalid: "Kontrollera kopplingskoden. Kopiera hela koden från läsaren, inklusive punkten.",
    unavailable: "Vyn kunde inte läsas. Kontrollera inloggning och butik. Öppna en lista under Inköpslistor eller visa ett helt personligt rabattkort på Startsida. Fliken Erbjudanden visar butikens kampanjer.",
    denied: "Läsaren avvisade anslutningen. Starta om läsaren och använd den nya kopplingskoden.",
    failed: "Ingen kontakt med läsaren. Kontrollera att den körs på den här datorn och att webbläsaren tillåter lokal åtkomst. Försök igen.",
    expired: "Anslutningen har gått ut. Starta läsaren på nytt för att läsa igen.",
    busy: "Läsaren är upptagen. Vänta ett ögonblick och försök igen.",
    loading: "Läser öppen vy…", last: "Senast läst", from: "Från appen", offers: "Personliga rabatter",
    checked: "Avbockad", openItem: "Öppen", unknown: "Status okänd", valid: "Giltig till",
    noVisible: "Inga personliga rabattkort syntes i den öppna vyn. Kontot kan ändå ha rabatter.",
    retryCards: "Kontrollera butik och dra nedåt på appens startsida för att uppdatera. Välj sedan Läs igen.",
    listOverview: "Inköpslistor",
    noLists: "Inga listor syns i den öppna vyn. Öppna en lista med varor i appen och välj Läs igen.",
    useHaList: "Använder du bara en HA-lista? Visa personliga rabatter på Startsida och välj Läs igen. Du behöver inte skapa en lista i appen.",
    repeated: "Samma varunamn syns med olika status. De raderna utelämnas. Öppna listan på nytt i City Gross och välj Läs igen om det ser fel ut.",
    appCompare: "Jämför med appens rabatter", appStep: "Steg 2 av 2 · Personliga rabatter",
    appCount: "Öppna rader i jämförelsen",
    appNext: "Välj Startsida längst ned till vänster i City Gross. Dra nedåt för att uppdatera och visa de personliga rabattkorten. Låt den här fliken vara synlig.",
    appPrivacy: "Bara synliga, entydigt öppna rader jämförs. Uppgifterna stannar i fliken i högst tre minuter från listläsningen. Inget läggs till i HA.",
    appConfirm: "Jag har kontrollerat att kontot och butiken är samma.",
    appRead: "Läs rabatter och jämför", appCancel: "Avbryt och rensa", appClear: "Rensa jämförelsen",
    appMatches: "Liknande text i applistan", appCleared: "Jämförelsen är rensad.",
    appExpired: "Läs applistan igen för en aktuell jämförelse.",
    wrongView: "Visa appens personliga rabatter vid den andra läsningen.",
    appRestart: "Jämförelsen är rensad. Börja om med applistan.",
    appResult: "Jämförelse med applistan · Beta",
    appMissing: "Ingen liknande öppen vara i applistan.",
    appHint: "Kontrollera sort, mängd och villkor i appen. Liknande namn betyder inte att rabatten gäller.",
    copy: "Kopiera öppna varor", target: "City Gross-lista i Home Assistant", store: "Välj butik",
    finding: "Hämtar butiker från Home Assistant…", noStore: "Det finns ingen tillgänglig City Gross-lista i Home Assistant.",
    chooseItems: "Välj varor", all: "Välj alla", selected: "Valda rader", review: "Granska urvalet",
    destination: "Till", row: "rad",
    excluded: "Avbockade, oklara och ogiltiga rader har utelämnats.",
    noEligible: "Det finns inga entydigt öppna varor att jämföra eller kopiera.",
    duplicates: "Lika rader räknas var för sig. Välj bara de exemplar du vill ha.",
    tooLarge: "Urvalet är för stort. Välj färre varor.",
    local: "Ditt urval finns bara i webbläsaren. När du förhandsgranskar skickas de valda varornas namn, mängd och enhet till Home Assistant. Appens lista ändras aldrig.",
    edit: "Ändra urval", cancel: "Avbryt", preview: "Förhandsgranska i Home Assistant",
    checking: "Kontrollerar vilka varor som redan finns…", count: "Nya rader", skipped: "Överhoppade rader",
    add: "Lägg till", saving: "Sparar i Home Assistant…", saved: "Tillagda rader",
    nothing: "Alla valda rader finns redan. Inget har lagts till.",
    retry: "Förhandsgranskningen misslyckades. Kontrollera butiken, varorna och din behörighet och försök igen.",
    stale: "Listan har ändrats eller är inte tillgänglig. Läs igen och granska ett nytt urval.",
    uncertain: "Det gick inte att bekräfta sparandet. Kontrollera listan i Home Assistant innan du kopierar igen.",
    compare: "Jämför med öppna varor", choose: "Välj en HA-lista", listLabel: "Inköpslista i Home Assistant",
    compareHint: "Jämförelsen letar efter ord på rabattkorten. Kontrollera alltid sort, mängd och villkor i appen.",
    matches: "Liknande text i listan", noMatch: "Inga liknande varunamn hittades på de synliga korten.",
    missing: "Ingen liknande öppen vara i HA-listan.",
    compareError: "Listan kunde inte läsas. Kontrollera att den är tillgänglig och försök igen.",
    comparing: "Jämför öppna varor…",
    changed: "Datumet har ändrats. Läs igen för att se aktuella rabatter.",
  },
  en: {
    menu: "Menu", title: "City Gross", intro: "Read from the app", preferred: "Preselected list",
    manual: "Your discount", clear: "Close and clear",
    manualHint: "Compare the product name with your list. Check the variety, amount and original terms.",
    manualEnd: "Details cleared. Enter the discount again to continue.",
    otherChannels: "You may also receive discounts by text message, mail or email.", terms: "City Gross coupon terms",
    lead: "See the items or personal discounts currently visible in the app. You choose when to read the view.",
    admin: "Only Home Assistant administrators can use the reader.",
    insecure: "Open Home Assistant over HTTPS or via localhost on the computer running the reader.",
    download: "Download reader", install: "Extract the latest reader on the same computer as the browser and Android emulator.",
    run: "Keep only your City Gross emulator running. Run this command in the extracted folder.",
    confirm: "Check the emulator name and HA address in the terminal. If both are correct, type ja and press Enter.",
    command: "Copy command", copied: "Command copied.",
    copyFailed: "Select and copy the command manually. The browser did not allow copying.",
    badOrigin: "The command requires a standard HTTPS address or localhost.",
    open: "Open a list under Inköpslistor so the items are visible. For personal discounts, tap Startsida at the bottom left of the app. Check your store and pull down to refresh.",
    label: "Pairing code", hint: "Use only the temporary code from the reader on your computer. Sign in to City Gross in the app.",
    connect: "Read open view", read: "Read again", close: "Disconnect",
    closeError: "View cleared. The reader did not confirm disconnection. Stop it with Ctrl+C in the terminal.",
    privacy: "Only visible rows are shown. The view may be incomplete. No account sync. The connection lasts up to ten minutes.",
    downloadError: "Could not download the reader. Check your Home Assistant privileges and try again.",
    invalid: "Check the pairing code. Copy the entire code from the reader including the period.",
    unavailable: "Could not read the view. Check your sign-in and store. Open a list under Inköpslistor or show an entire personal discount card on Startsida. The Erbjudanden tab shows store promotions.",
    denied: "The reader denied access. Restart it and use the new pairing code.",
    failed: "Cannot connect to the reader. Check that it is running on this computer and that the browser allows local access. Try again.",
    expired: "Connection expired. Restart the reader to read again.",
    busy: "The reader is busy. Wait a moment and try again.",
    loading: "Reading open view…", last: "Last read", from: "From the app", offers: "Personal discounts",
    checked: "Completed", openItem: "Open", unknown: "Status unknown", valid: "Valid through",
    noVisible: "No personal discount cards were visible in this view. Your account may still have offers.",
    retryCards: "Check the store and pull down on the app home screen to refresh. Then select Read again.",
    listOverview: "Shopping lists",
    noLists: "No lists are visible in this view. Open a list with items in the app and select Read again.",
    useHaList: "Only using an HA list? Show personal discounts on Startsida and select Read again. You can compare them without creating a list in the app.",
    repeated: "The same item name appears with different statuses. These rows are excluded. If this looks wrong, reopen the list in City Gross and select Read again.",
    appCompare: "Compare with app discounts", appStep: "Step 2 of 2 · Personal discounts",
    appCount: "Open rows to compare",
    appNext: "Tap Startsida at the bottom left of the City Gross app. Pull down to refresh and show your personal discount cards. Keep this tab visible.",
    appPrivacy: "Only clearly open, visible items are compared. Details stay in this tab for up to three minutes from the list read. Nothing is added to HA.",
    appConfirm: "I checked that the account and store are the same.",
    appRead: "Read discounts and compare", appCancel: "Cancel and clear", appClear: "Clear comparison",
    appMatches: "Similar text in your app list", appCleared: "Comparison cleared.",
    appExpired: "Read the app list again for a current comparison.",
    wrongView: "Show personal discounts on the second read.",
    appRestart: "Comparison cleared. Start again with the app list.",
    appResult: "App list comparison · Beta",
    appMissing: "No similar open item in the app list.",
    appHint: "Check the variety, amount and terms in the app. A similar name does not guarantee eligibility.",
    copy: "Copy open items", target: "City Gross list in Home Assistant", store: "Choose a store",
    finding: "Getting stores from Home Assistant…", noStore: "No City Gross list is available in Home Assistant.",
    chooseItems: "Choose items", all: "Select all", selected: "Selected rows", review: "Review selection",
    destination: "To", row: "row",
    excluded: "Completed, ambiguous and invalid rows have been left out.",
    noEligible: "No clearly open items to compare or copy.",
    duplicates: "Matching rows count separately. Select only the copies you want.",
    tooLarge: "The selection is too large. Choose fewer items.",
    local: "Your selection is still in this browser. Previewing sends the selected names, quantities and units to Home Assistant. The list in the app stays unchanged.",
    edit: "Edit selection", cancel: "Cancel", preview: "Preview in Home Assistant",
    checking: "Checking for existing items…", count: "New rows", skipped: "Skipped rows",
    add: "Add", saving: "Saving to Home Assistant…", saved: "Rows added",
    nothing: "All selected rows were already on the list. Nothing was added.",
    retry: "Could not preview the items. Check the store, items and your access, then try again.",
    stale: "The list has changed or is unavailable. Read again and review a new selection.",
    uncertain: "Could not confirm the save. Check the list in Home Assistant before copying again.",
    compare: "Compare open items", choose: "Choose an HA list", listLabel: "Home Assistant shopping list",
    compareHint: "Compare words on the cards. Check the variety, amount and conditions in the app.",
    matches: "Similar text in your list", noMatch: "No similar item names found on the visible cards.",
    missing: "No similar open item in the HA list.",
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
  ol small { margin-top:6px; }
  ol small:empty { display:none; }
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
  .copy { border-top:1px solid var(--divider-color,#d7e0e2); margin-top:16px; padding-top:16px; }
  .copy .actions, .copy p, .copy h3 { margin-top:12px; }
  .copy button:disabled { cursor:default; }
  .copy ul { margin-top:0; }
  .copy li { padding:0; }
  .copy label { display:flex; gap:10px; align-items:center; min-height:46px; width:100%; cursor:pointer; }
  .copy input { min-height:20px; width:20px; flex:none; margin:0; accent-color:var(--primary-color,#0076a1); }
  .copy strong { display:block; margin-top:12px; }
  .copy select { min-width:0; }
  .app-step { margin-top:12px; }
  .app-step p { margin:12px 0; }
  .app-step label { margin:8px 0; }
  .copy .summary li { padding:6px 0; }
  details { margin-bottom:20px; border-bottom:1px solid var(--divider-color,#d7e0e2); }
  details[open] { padding-bottom:16px; }
  a { color:var(--primary-color,#0076a1); }
  .manual { margin-bottom:16px; }
  .preferred { margin:0 0 14px; font-weight:500; }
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
  if (shape(data, ["state"]) && ["no_visible_offers", "list_overview"].includes(data.state)) return true;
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

const itemKey = (item) => item.name.normalize("NFC").trim().replace(/\s+/gu, " ").toLocaleLowerCase("sv-SE");

// Never infer an open item from an unknown section or a conflicting label.
// Retain individual copies so HA can match their multiplicity on a later read.
function openRows(items, unclear) {
  const rows = [];
  items.forEach((item, index) => {
    if (item.checked !== false || unclear.has(itemKey(item))) return;
    const name = item.name.trim();
    const amount = item.quantity + " " + item.unit;
    const summary = amount + " " + name;
    // share.py accepts free text with an echoed name. Never include a title,
    // article number, pairing data or fields from another kind of view.
    if ([...summary].length > 255 || !Number(item.quantity.replace(",", ".")) || !/\p{L}/u.test(name) ||
        /[⬜✅\p{Zl}\p{Zp}]|www\.|\b[a-z][a-z0-9+.-]*:\S|\b[a-z0-9]+_[a-z0-9]+\b/iu.test(name)) return;
    rows.push({ index: index + 1, summary, text: "⬜ " + amount + ", " + name + " (" + name + ")" });
  });
  return rows;
}

const optionsPath = "config/config_entries/options/flow";

async function stores(api) {
  const entries = await api("GET", "config/config_entries/entry?domain=citygross");
  return entries.filter((entry) => entry?.domain === "citygross" && entry.state === "loaded" &&
    entry.supports_options === true && !entry.disabled_by && typeof entry.title === "string" &&
    entry.title.trim() && typeof entry.entry_id === "string" && /^[a-z0-9_-]+$/i.test(entry.entry_id));
}

async function discardFlow(api, id) {
  // Best effort, including when a late init reply arrives after cancellation.
  // Only ids returned by our own successful init are ever used here.
  try {
    await api("DELETE", optionsPath + "/" + id);
  } catch {
    // A lost connection or revoked access cannot turn a preview into a write.
  }
}

function words(value) {
  const tokens = value.normalize("NFC").toLocaleLowerCase("sv-SE").match(/\p{L}+|\d+(?:[.,]\d+)?/gu) || [];
  return tokens.filter((word, i) => !/^\d/.test(word) &&
    !(i && /^\d/.test(tokens[i - 1]) &&
      /^(?:g|hg|kg|ml|cl|dl|l|liter|st|stycken|pkt|förp|fp|pack|påse|påsar|msk|tsk|krm|x)$/.test(word)));
}

function percentages(value) {
  const found = value.matchAll(/(\d+(?:[.,]\d+)?)\s*%/g);
  return Array.from(found, ([, n]) => Number(n.replace(",", ".")));
}

// The panel never keeps a view for more than ten minutes. Swedish daylight
// saving transitions cannot occur during the last ten minutes of the day.
function midnightLimit(start) {
  const now = new Date(start);
  const clock = stockholm.format(now).split(" ")[1];
  if (!clock.startsWith("23:5")) return Infinity;
  const [, minute, second] = clock.split(":").map(Number);
  return start + ((60 - minute) * 60 - second) * 1000 - now.getMilliseconds();
}

function showMatches(output, summaries, label, missing, manual = false) {
  const open = summaries.map((summary) => ({ summary, terms: words(summary), variants: percentages(summary) }))
    .filter(({ terms }) => terms.length);
  const unmatched = [];
  let found = false;
  for (const article of output.querySelectorAll("article")) {
    const fields = [article.querySelector("h3")];
    if (!manual) fields.push(article.querySelector("p"));
    const text = fields
      .map((field) => field.textContent.split(/\b(?:gäller\s+(?:ej|inte)|exkluderar|ej på)(?=\s|$)/iu)[0]).join(" ");
    const terms = new Set(words(text));
    const variants = new Set(percentages(text.replace(/\d+(?:[.,]\d+)?\s*%\s*(?:rabatt|på(?=\s|$))/giu, "")));
    const names = open.filter((item) => item.terms.every((word) => terms.has(word)) &&
      item.variants.every((n) => variants.has(n))).map((item) => item.summary);
    if (!names.length) {
      unmatched.push(article);
      continue;
    }
    found = true;
    const extra = names.length > 5 ? " · +" + (names.length - 5) : "";
    article.append(node("p", label + " · " + names.slice(0, 5).join(", ") + extra, "similar"));
  }
  if (found) {
    for (const article of unmatched) article.append(node("small", missing, "unmatched"));
  }
  return found;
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
  #copy;
  #app;
  #manual = false;
  #preferred;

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
      if (this.#preferred && !this.#canCompare(this.#preferred.id)) this.#takePreferredList();
      const selected = this.#section?.querySelector(".compare select")?.value;
      if (selected && !this.#canCompare(selected)) {
        this.#section.querySelectorAll(".similar, .unmatched, .compare").forEach((el) => el.remove());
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
    document.addEventListener("visibilitychange", this.#visibility);
    this.#render();
  }

  disconnectedCallback() {
    window.removeEventListener("pagehide", this.#leave);
    window.removeEventListener("location-changed", this.#checkLocation);
    window.removeEventListener("popstate", this.#checkLocation);
    document.removeEventListener("visibilitychange", this.#visibility);
    this.#stop();
  }

  #leave = () => this.#stop();
  #visibility = () => {
    if (document.hidden) this.#takePreferredList();
    if ((this.#manual || this.#app) && document.hidden) this.#stop();
    else if (Date.now() >= this.#deadline) this.#stop(this.#t.expired);
  };
  #checkLocation = () => {
    if (location.pathname.replace(/\/$/, "") !== "/citygross-account") this.#stop();
  };

  #stop(reason, revoke = true, manual = false) {
    this.#takePreferredList();
    if (this.#copy?.writing && this.#user) reason = [reason, this.#t.uncertain].filter(Boolean).join(" ");
    this.#endCopy();
    this.#clearApp();
    this.#manual = false;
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

  #canCompare(id) {
    const h = this.#hass;
    return this.#user && h?.user?.is_admin && this.#user === h.user.id &&
      h.connected !== false && h.connection?.connected !== false && availableList(id, h.states?.[id]);
  }

  #takePreferredList() {
    const hint = this.#preferred;
    if (!hint) return;
    this.#preferred = undefined;
    clearTimeout(hint.timer);
    hint.label.remove();
    if (Date.now() < hint.until && !document.hidden && this.#canCompare(hint.id)) return hint.id;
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
    // A real user change, including loss of admin access during navigation,
    // must discard the one-use hint. The element may connect before hass is set.
    const id = this.#hass?.user && location.pathname.replace(/\/$/, "") === "/citygross-account"
      ? customElements.get("citygross-shopping-card")?.takeComparisonList?.(this.#user) : undefined;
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

    if (id && this.#canCompare(id)) {
      const name = this.#hass.states[id].attributes?.friendly_name || id;
      const label = node("p", t.preferred + " · " + name, "preferred");
      this.#main.prepend(label);
      this.#preferred = {id, label, until: Date.now() + 600000,
        timer: setTimeout(() => this.#takePreferredList(), 600000)};
    }
    const steps = node("ol");
    const install = node("li", t.install);
    install.append(button(t.download, (e) => this.#download(e.currentTarget), "secondary"));
    steps.append(install, this.#commandStep(), node("li", t.open));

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
    this.#section.append(personalOffer(this.#lang, (offer) => this.#showManual(offer)),
      node("h2", t.intro), node("p", t.lead), steps, form);
  }

  #commandStep() {
    const t = this.#t;
    // Browser origins can contain shell metacharacters. Never include a path,
    // HA credentials, an emulator name or a pairing code in a pasted command.
    const { origin, hostname, protocol } = location;
    const local = /^(localhost|127(?:\.\d+){3}|\[::1\])$/.test(hostname);
    if (!(protocol === "https:" || (local && protocol === "http:")) ||
        !/^(?:[a-z0-9.-]+|\[[a-f0-9:.]+\])$/.test(hostname)) return node("li", t.badOrigin);
    const step = node("li", t.run);
    const command = 'python citygross_reader.py --ha-origin "' + origin + '"';
    const status = node("small");
    status.setAttribute("aria-live", "polite");
    const copy = button(t.command, async () => {
      if (!copy.isConnected || !this.#sameAdmin()) return;
      try {
        await navigator.clipboard.writeText(command);
        status.textContent = t.copied;
      } catch {
        status.textContent = t.copyFailed;
      }
    }, "secondary");
    step.append(node("code", command), copy, status, node("small", t.confirm));
    return step;
  }

  #showManual(offer) {
    if (!this.isConnected || !this.#user || this.#pair) return;
    // Replace the unpaired form, keeping the card's choice for this preview.
    clearTimeout(this.#timer);
    this.#manual = true;
    const t = this.#t;
    const close = button(t.clear, () => this.#stop(), "secondary");
    const output = node("div", "", "manual");
    output.append(node("h2", t.manual));
    this.#section.replaceChildren(output, close);
    this.#main.querySelector("footer").remove();
    this.#deadline = Date.now() + 600000;
    this.#timer = setTimeout(() => this.#stop(t.manualEnd), 600000);
    this.#showOffers(output, [offer], true);
    close.focus({preventScroll: true});
    this.scrollTop = 0;
  }

  #showOffers(output, offers, manual = false, app = null) {
    for (const { title, description, expires } of offers) {
      const article = node("article");
      article.append(node("h3", title), node("p", description), node("time", this.#t.valid + " " + expires));
      output.append(article);
    }
    if (app) {
      const t = this.#t;
      const found = showMatches(output, app.summaries, t.appMatches, t.appMissing);
      app.summaries.length = 0;
      const result = node("div", "", "compare");
      result.append(node("p", found ? t.appHint : t.noMatch),
        button(t.appClear, () => this.#clearApp(t.appCleared), "secondary"));
      output.append(result);
      app.shown = true;
      return;
    }
    this.#addComparison(output, manual);
    const end = midnightLimit(Date.now());
    if (Number.isFinite(end)) {
      this.#dayTimer = setTimeout(() => {
        if (manual) this.#stop(this.#t.manualEnd);
        else this.#message(this.#t.changed);
      }, end - Date.now());
    }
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
    this.#section.querySelector(":scope > [role]")?.remove();
    const message = node("div", text);
    message.setAttribute("role", error ? "alert" : "status");
    this.#section.append(message);
    return message;
  }

  #clearApp(reason) {
    const app = this.#app;
    if (!app) return;
    this.#app = undefined;
    clearTimeout(app.timer);
    app.summaries.length = 0;
    this.#inFlight?.abort();
    this.#inFlight = undefined;
    const refresh = this.#section.querySelector("button");
    refresh.disabled = refresh.hidden = false;
    if (reason) {
      this.#message(reason, false);
      refresh.focus();
    }
  }

  #prepareApp(summaries, readAt) {
    if (!this.#sameAdmin()) return;
    const t = this.#t;
    const until = Math.min(this.#deadline, readAt + 180000, midnightLimit(readAt));
    if (document.hidden || Date.now() >= until) return this.#message(t.appExpired);
    const app = this.#app = { summaries, until };
    app.timer = setTimeout(() => {
      if (this.#app === app) this.#clearApp(t.appExpired);
    }, until - Date.now());
    this.#section.querySelector("button").hidden = true;
    const output = this.#message("", false);
    const step = node("div", "", "copy app-step");
    const label = node("label");
    const check = node("input");
    check.type = "checkbox";
    label.append(check, node("span", t.appConfirm));
    const actions = node("div", "", "actions");
    const compare = button(t.appRead, () => {
      if (check.checked && this.#app === app && compare.isConnected) this.#read(app);
    });
    compare.disabled = true;
    check.addEventListener("change", () => { compare.disabled = !check.checked; });
    actions.append(compare, button(t.appCancel, () => this.#clearApp(t.appCleared), "secondary"));
    step.append(node("strong", t.appCount + " · " + summaries.length), node("p", t.appNext),
      node("small", t.appPrivacy), label, actions);
    output.append(node("h2", t.appStep), step);
    check.focus();
  }

  #listActions(output, source, rows, total, readAt) {
    const t = this.#t;
    if (!rows.length) {
      output.append(node("small", t.noEligible));
      return;
    }
    const box = node("div", "", "copy");
    const start = node("div", "", "actions");
    start.append(button(t.appCompare, () => {
      if (start.isConnected && !this.#inFlight && !this.#copy) {
        this.#prepareApp(rows.map((row) => row.summary), readAt);
      }
    }));
    box.append(start);
    source.before(box);
    if (typeof this.#hass.callApi !== "function") return;
    start.append(button(t.copy, () => {
      if (this.#copy || !start.isConnected) return;
      const job = this.#copy = {
        box, source, start, api: this.#hass.callApi.bind(this.#hass),
        refresh: this.#section.querySelector("button"),
      };
      if (!this.#active(job)) return;
      job.cancel = button(t.cancel, () => {
        if (this.#active(job) && !job.writing) this.#endCopy();
      }, "secondary");
      source.hidden = true;
      box.replaceChildren(node("p", t.finding), job.cancel);
      this.#choose(job, rows, total);
    }, "secondary"));
  }

  #sameAdmin() {
    const user = this.#hass?.user;
    if (this.#user && user?.is_admin && user.id === this.#user) return true;
    // Apply the usual teardown even if the user object changed in place.
    this.hass = this.#hass;
    return false;
  }

  #active(job) {
    if (this.#copy !== job || !job.box.isConnected || !this.#sameAdmin()) return false;
    if (Date.now() >= this.#deadline) {
      this.#stop(this.#t.expired);
      return false;
    }
    return true;
  }

  #endCopy(message, retry = false) {
    const job = this.#copy;
    if (!job) return;
    this.#copy = undefined;
    clearTimeout(job.timer);
    if (job.flow && !job.writing) discardFlow(job.api, job.flow);
    job.refresh.disabled = job.source.hidden = false;
    job.box.replaceChildren();
    if (message) {
      const notice = node("p", message);
      notice.tabIndex = -1;
      job.box.append(notice);
      notice.focus();
    }
    if (!message || retry) job.box.append(job.start);
  }

  async #choose(job, rows, total) {
    const t = this.#t;
    let targets;
    try {
      targets = await stores(job.api);
    } catch {
      if (this.#active(job)) this.#endCopy(t.retry, true);
      return;
    }
    if (!this.#active(job)) return;
    if (!targets.length) return this.#endCopy(t.noStore, true);
    const form = node("div");
    const label = node("label", t.target);
    const select = node("select");
    select.id = label.htmlFor = "citygross-store";
    select.add(new Option(t.store, ""));
    for (const { title, entry_id } of targets) {
      const duplicate = targets.some((other) => other.entry_id !== entry_id && other.title === title);
      select.add(new Option(duplicate ? title + " · " + entry_id : title, entry_id));
    }
    form.append(label, select, node("h3", t.chooseItems));
    if (rows.length !== total) form.append(node("small", t.excluded));
    const counts = new Map();
    for (const { summary } of rows) counts.set(summary, (counts.get(summary) || 0) + 1);
    if (counts.size !== rows.length) form.append(node("small", t.duplicates));
    const checkbox = (container, text) => {
      const item = node("label");
      const input = node("input");
      input.type = "checkbox";
      item.append(input, node("span", text));
      container.append(item);
      return input;
    };
    const all = checkbox(form, t.all);
    const list = node("ul");
    const choices = rows.map((row) => {
      const li = node("li");
      list.append(li);
      const suffix = counts.get(row.summary) > 1 ? " · " + t.row + " " + row.index : "";
      return checkbox(li, row.summary + suffix);
    });
    const count = node("strong");
    count.setAttribute("aria-live", "polite");
    const actions = node("div", "", "actions");
    const review = button(t.review, () => {
      if (!this.#active(job) || !review.isConnected || review.disabled) return;
      const target = targets.find((entry) => entry.entry_id === select.value);
      if (!target) return;
      const selected = rows.filter((_, i) => choices[i].checked);
      const summary = node("ul", "", "summary");
      for (const row of selected) summary.append(node("li", row.summary));
      const heading = node("h3", t.destination + " " + select.selectedOptions[0].textContent);
      heading.tabIndex = -1;
      const note = node("p", t.local);
      const next = node("div", "", "actions");
      const proceed = button(t.preview, () => {
        if (!this.#active(job) || !proceed.isConnected) return;
        this.#preview(job, target, selected, note, next);
      });
      const edit = button(t.edit, () => {
        if (!this.#active(job) || !edit.isConnected) return;
        actions.append(job.cancel);
        job.box.replaceChildren(form);
        select.focus();
      }, "secondary");
      next.append(proceed, edit, job.cancel);
      job.box.replaceChildren(heading, node("p", t.selected + " · " + selected.length), summary, note, next);
      heading.focus();
    });
    const update = () => {
      const selected = rows.filter((_, i) => choices[i].checked);
      all.checked = selected.length === rows.length;
      all.indeterminate = !!selected.length && !all.checked;
      const tooLarge = new TextEncoder().encode(selected.map((row) => row.text).join("\n")).length > 65536;
      count.textContent = tooLarge ? t.tooLarge : t.selected + " · " + selected.length;
      review.disabled = !select.value || !selected.length || tooLarge;
    };
    all.addEventListener("change", () => {
      for (const choice of choices) choice.checked = all.checked;
    });
    form.addEventListener("change", update);
    update();
    actions.append(review, job.cancel);
    form.append(list, count, actions);
    job.box.replaceChildren(form);
    select.focus();
  }

  async #preview(job, target, selected, note, actions) {
    const t = this.#t;
    note.textContent = t.checking;
    actions.replaceChildren(job.cancel);
    try {
      // Recheck the selected config entry before creating a fresh admin flow.
      const entries = await stores(job.api);
      if (!this.#active(job)) return;
      if (!entries.some((entry) => entry.entry_id === target.entry_id && entry.title === target.title)) {
        return this.#endCopy(t.stale);
      }
      const handler = target.entry_id;
      const init = await job.api("POST", optionsPath, { handler });
      if (init?.type !== "form" || init.handler !== handler || init.step_id !== "init" ||
          typeof init.flow_id !== "string" || !/^[0-9a-f]{32}$/i.test(init.flow_id)) throw Error();
      if (!this.#active(job)) return discardFlow(job.api, init.flow_id);
      job.flow = init.flow_id;
      if (init.last_step || !init.data_schema?.some((field) => field.name === "text") ||
          Object.keys(init.errors || {}).length) throw Error();
      const result = await job.api("POST", optionsPath + "/" + job.flow, {
        text: selected.map((row) => row.text).join("\n"), include_completed: false, compare_only: false,
      });
      if (!this.#active(job)) return;
      if (result?.handler !== handler || result.flow_id !== job.flow) throw Error();
      if (result.type === "abort") {
        job.flow = undefined;
        if (result.reason === "nothing_new") return this.#endCopy(t.nothing);
        return this.#endCopy(t.stale);
      }
      const { count, skipped } = result.description_placeholders || {};
      if (result.type !== "form" || result.step_id !== "confirm" || result.last_step !== true ||
          Object.keys(result.errors || {}).length ||
          typeof count !== "string" || !/^[1-9]\d*$/.test(count) ||
          typeof skipped !== "string" || !/^(?:0|[1-9]\d*)$/.test(skipped) ||
          Number(count) + Number(skipped) !== selected.length) throw Error();
      note.textContent = t.count + " · " + count + " — " + t.skipped + " · " + skipped;
      const confirm = button(t.add + " · " + count, () => this.#confirm(job, handler, count));
      actions.prepend(confirm);
      // Announce the counts without putting keyboard focus on a write action.
      note.tabIndex = -1;
      note.focus();
    } catch {
      if (this.#active(job)) this.#endCopy(t.retry, true);
    }
  }

  async #confirm(job, handler, count) {
    if (!this.#active(job) || job.writing || !job.flow) return;
    const t = this.#t;
    job.writing = job.refresh.disabled = true;
    job.box.replaceChildren(node("p", t.saving));
    // Never replay or abort an uncertain write. A subsequent copy requires
    // a new manual read, a new preview and the server's revision check.
    job.timer = setTimeout(() => {
      if (this.#active(job)) this.#endCopy(t.uncertain);
    }, 20000);
    try {
      const result = await job.api("POST", optionsPath + "/" + job.flow, {});
      if (!this.#active(job)) return;
      if (result?.handler !== handler || result.flow_id !== job.flow) throw Error();
      if (result.type === "create_entry") return this.#endCopy(t.saved + " · " + count);
      if (result.type === "abort" && ["changed", "unavailable"].includes(result.reason)) {
        return this.#endCopy(t.stale);
      }
      this.#endCopy(t.uncertain);
    } catch {
      if (this.#active(job)) this.#endCopy(t.uncertain);
    }
  }

  #addComparison(output, manual) {
    const preferred = this.#takePreferredList();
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
    const hint = manual ? t.manualHint : t.compareHint;
    const note = node("small", hint);
    note.setAttribute("aria-live", "polite");
    const clear = () => output.querySelectorAll(".similar, .unmatched").forEach((el) => el.remove());
    const compare = button(t.compare, async () => {
      const id = select.value;
      clear();
      if (!this.#canCompare(id)) {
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
        if (!Array.isArray(rows) || !this.#canCompare(id)) throw Error();
        const open = rows.filter((item) => item?.status === "needs_action" && safeText(item.summary))
          .map(({ summary }) => summary);
        const found = showMatches(output, [...new Set(open)], t.matches, t.missing, manual);
        note.textContent = found ? hint : t.noMatch;
      } catch {
        clear();
        note.textContent = t.compareError;
      } finally {
        compare.disabled = select.disabled = false;
      }
    }, "secondary");
    if (preferred) select.value = preferred;
    compare.disabled = !select.value;
    select.addEventListener("change", () => {
      clear();
      compare.disabled = !select.value;
      note.textContent = hint;
    });
    box.append(label, select, compare, note);
    output.append(box);
  }

  async #read(app = null) {
    if (!this.#pair || this.#inFlight || this.#copy?.writing || !this.#sameAdmin()) return;
    if (this.#app && this.#app !== app) return;
    if (app && (this.#app !== app || document.hidden || Date.now() >= app.until)) {
      return this.#clearApp(this.#t.appExpired);
    }
    this.#endCopy();
    const t = this.#t;
    const control = new AbortController();
    this.#inFlight = control;
    clearTimeout(this.#dayTimer);
    const refresh = this.#section.querySelector("button");
    refresh.disabled = true;
    const loading = this.#message(t.loading, false);
    if (app) {
      const actions = node("div", "", "actions app-step");
      actions.append(button(t.appCancel, () => {
        if (this.#app === app) this.#clearApp(t.appCleared);
      }, "secondary"));
      loading.append(actions);
    }
    const timer = setTimeout(() => control.abort(), 15000);
    const start = Date.now();
    try {
      const response = await request(this.#pair, "read", control.signal);
      if (this.#inFlight !== control || !this.#sameAdmin()) return;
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
      if (this.#inFlight !== control || !this.#sameAdmin()) return;
      if (Date.now() >= this.#deadline) return this.#stop(t.expired);
      if (app && (document.hidden || Date.now() >= app.until)) return this.#clearApp(t.appExpired);
      const now = new Date();
      const [today, clock] = stockholm.format(now).split(" ");
      if (!validView(data, today)) return this.#message(t.unavailable);
      if (app && ["list", "list_overview"].includes(data.state)) return this.#message(t.wrongView);
      const output = this.#message("", false);
      const heading = data.state === "list_overview" ? t.listOverview :
        data.state === "list" ? data.title : app && data.state === "offers" ? t.appResult : t.offers;
      output.append(node("h2", heading),
        node("time", t.last + " " + clock + " · " + t.from));
      if (data.state === "list_overview") {
        output.append(node("p", t.noLists), node("p", t.useHaList));
        return;
      }
      if (data.state === "no_visible_offers") {
        const note = node("p", t.otherChannels + " ");
        const terms = node("a", t.terms);
        terms.href = "https://www.citygross.se/kundservice/allmanna-villkor/allmanna-villkor-rabattkoder-kuponger";
        terms.target = "_blank";
        terms.rel = "noopener noreferrer";
        note.append(terms);
        output.append(node("p", app ? t.noVisible : t.noVisible + " " + t.retryCards), note);
        return;
      }
      if (data.state === "list") {
        // The app may briefly retain the previous row's name after moving a
        // checked item. Identical names are also valid, so preserve both rows.
        const unclear = new Set(data.items.filter((item) => item.checked !== false).map(itemKey));
        if (data.items.some((item) => item.checked === false && unclear.has(itemKey(item)))) {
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
        this.#listActions(output, items, openRows(data.items, unclear), data.items.length, start);
      } else {
        this.#showOffers(output, data.offers, false, app);
      }
    } catch {
      if (this.#inFlight === control) this.#message(t.failed);
    } finally {
      clearTimeout(timer);
      if (this.#inFlight === control) {
        this.#inFlight = undefined;
        refresh.disabled = false;
        if (app && !app.shown) {
          this.#section.querySelector(":scope > [role]")?.append(node("p", t.appRestart));
          this.#clearApp();
        }
      }
    }
  }
}

if (!customElements.get("citygross-account-panel")) {
  customElements.define("citygross-account-panel", CityGrossAccountPanel);
}
