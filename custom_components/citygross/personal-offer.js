// One manually entered product discount. No reader, account or network access.
const copy = {
  sv: {
    summary: "Jämför en egen rabatt",
    hint: "Ange en varurabatt från appen, brev, sms eller mejl. För rabatt på hela köpet, läs villkoren i originalet.",
    privacy: "Ange aldrig koder, länkar eller meddelanden. Uppgifterna stannar i webbläsaren och rensas efter tio minuters inaktivitet. Ingen rabatt dras av eller löses in.",
    product: "Varunamn", amount: "Rabatt", unit: "Enhet", date: "Giltig till och med (svensk tid)",
    preview: "Visa rabatt", manual: "rabatt · Manuellt angiven. Kontrollera villkoren i originalet.",
    invalidProduct: "Skriv bara ett kort varunamn, till exempel Havredryck.",
    invalidAmount: "Ange ett belopp över noll med högst två decimaler, högst 100 % eller 9 999,99 kr.",
    invalidDate: "Välj dagens datum i Sverige eller ett senare datum.",
  },
  en: {
    summary: "Compare your own discount",
    hint: "Enter a product discount from the app, a letter, a text message or an email. For discounts on the whole purchase, check the original terms.",
    privacy: "Never enter codes, links or messages. Details stay in this browser and clear after ten minutes of inactivity. No discount is applied or redeemed.",
    product: "Product name", amount: "Discount", unit: "Unit", date: "Valid through (Swedish time)",
    preview: "Preview discount", manual: "off · Entered manually. Check the original terms.",
    invalidProduct: "Enter only a short product name, such as Oat milk.",
    invalidAmount: "Enter a positive discount with up to two decimal places, at most 100% or SEK 9,999.99.",
    invalidDate: "Choose today’s date in Sweden or a later date.",
  },
};

const stockholm = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm" });
const today = () => stockholm.format(new Date());

function isProduct(name) {
  // Keep food names and common variants such as "Mjölk 3 %" and "Ägg 12-pack".
  if (name.length > 50 || name.split(" ").length > 8 || !/^\p{L}/u.test(name)) return false;
  const plain = name.replace(/\b\d{1,3}(?:[.,]\d{1,2})? ?(?:%|kg\b|g\b|ml\b|cl\b|dl\b|l\b|-pack\b)/giu, "");
  return /^[\p{L} '&’\-]+$/u.test(plain) &&
    !/\b(?:\w*(?:kod|code)(?:en)?|pin|lösenord|inlösen|voucher|kupong|rabatt|discount|coupon|sms|mejl|gäller|villkor)\b/iu.test(name) &&
    !/\b(?:(?:varu|kund)korg(?:en)?|kundvagn(?:en)?|(?:in)?köpet|kassan|alla varor|hela sortimentet|cart|basket|purchase|order|all items)\b/iu.test(name);
}

function node(tag, text = "") {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

// The panel can replace an entire shadow tree. Use the DOM lifecycle for cleanup.
if (!customElements.get("citygross-personal-fields")) {
  customElements.define("citygross-personal-fields", class extends HTMLElement {
    connectedCallback() { this.stop = this.start?.(); }
    disconnectedCallback() { this.stop?.(); this.stop = undefined; }
  });
}

export function personalOffer(lang, onPreview) {
  const t = lang === "sv" ? copy.sv : copy.en;
  const details = node("details");
  const summary = node("summary", t.summary);
  summary.style.cssText = "cursor:pointer;padding:12px 0;font-weight:500";
  const fields = node("citygross-personal-fields");
  fields.style.display = "block";
  const form = node("form");
  form.autocomplete = "off";
  form.noValidate = true;
  form.spellcheck = false;
  const row = node("div");
  row.className = "actions";
  const field = (parent, label, type) => {
    const wrapper = node("label", label);
    if (parent === row) wrapper.style.cssText = "flex:1;min-width:0";
    const input = node(type === "select" ? "select" : "input");
    if (type !== "select") input.type = type;
    input.required = true;
    wrapper.append(input);
    parent.append(wrapper);
    return input;
  };
  form.append(node("p", t.hint), node("small", t.privacy));
  const product = field(form, t.product, "text");
  product.setAttribute("autocorrect", "off");
  form.append(row);
  const amount = field(row, t.amount, "text");
  amount.inputMode = "decimal";
  const unit = field(row, t.unit, "select");
  unit.add(new Option(lang === "sv" ? "kr" : "SEK", "kr"));
  unit.add(new Option("%", "%"));
  const date = field(form, t.date, "date");
  const submit = node("button", t.preview);
  submit.type = "submit";
  form.append(submit);
  fields.append(form);
  details.append(summary, fields);

  fields.start = () => {
    const events = new AbortController();
    const options = { signal: events.signal };
    let timer, deadline;
    const clear = () => {
      clearTimeout(timer);
      deadline = undefined;
      form.reset();
      for (const control of [product, amount, unit, date]) control.setCustomValidity("");
    };
    const expired = () => deadline !== undefined && Date.now() >= deadline;
    details.addEventListener("toggle", () => {
      if (details.open) date.min = today();
      else clear();
    }, options);
    window.addEventListener("pagehide", clear, options);
    document.addEventListener("visibilitychange", () => { if (expired()) clear(); }, options);
    form.addEventListener("input", (event) => {
      if (expired()) return clear();
      event.target.setCustomValidity("");
      clearTimeout(timer);
      deadline = Date.now() + 600000;
      timer = setTimeout(clear, 600000);
    }, options);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!details.open || expired()) return clear();
      const title = product.value.normalize("NFC").trim().replace(/ +/g, " ");
      const raw = amount.value.trim();
      const value = Number(raw.replace(",", "."));
      const percent = unit.value === "%";
      const expires = date.value;
      date.min = today();
      product.setCustomValidity(isProduct(title) ? "" : t.invalidProduct);
      amount.setCustomValidity(/^\d{1,4}(?:[.,]\d{1,2})?$/.test(raw) && value > 0 &&
        (percent ? value <= 100 : unit.value === "kr") ? "" : t.invalidAmount);
      date.setCustomValidity(/^\d{4}-\d{2}-\d{2}$/.test(expires) && expires >= date.min ? "" : t.invalidDate);
      if (!form.reportValidity()) return;
      const number = value.toLocaleString(lang === "sv" ? "sv-SE" : "en-GB", {
        useGrouping: false, minimumFractionDigits: !percent && !Number.isInteger(value) ? 2 : 0,
      });
      const discount = lang === "sv" ? number + " " + unit.value : percent ? number + "%" : "SEK " + number;
      clear();
      details.open = false;
      summary.focus();
      onPreview({ title, description: discount + " " + t.manual, expires });
    }, options);
    return () => { events.abort(); clear(); };
  };
  return details;
}
