# City Gross för Home Assistant

Jämför din inköpslista med veckans webberbjudanden hos City Gross. Välj en eller flera svenska butiker och använd din vanliga att göra-lista i Home Assistant eller skapa en separat lista för varje butik. Du behöver inget City Gross-konto.

- Se antalet aktuella prisrader, hur många som kräver PRIO och en länk till butikens reklamblad.
- Lägg till **City Gross** på kontrollpanelen. Se upp till fem förslag per öppen vara och vad den mängd du vill köpa kan kosta med och utan PRIO.
- Jämför en egen varurabatt med öppna varor i webbläsaren. Du behöver varken dela rabattkoden eller installera en emulator för att skriva in rabatten själv.
- Kopiera en delad inköpslista eller välj enstaka öppna varor från en synlig appvy. Granska importen och behåll befintliga avbockningar.
- Jämför en öppen lista i appen med synliga personliga rabattkort utan att kopiera varorna till HA. Den här betafunktionen kräver en Android-emulator.

Inofficiell integration för Home Assistant 2026.12 eller senare. Projektet är fristående från City Gross. [English summary](#english) · [MIT-licens](LICENSE)

<!-- ha-marketplace:exclude-start -->

## Installation

[![Öppna City Gross i Home Assistant Marketplace](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=ironyh&repository=ha-citygross&category=integration)

Öppna länken som administratör eller sök efter **citygross** utan mellanslag i Marketplace. Välj integrationen **City Gross** från `ironyh/ha-citygross`, tryck på **Installera** och följ anvisningarna. Du väljer butik efter installationen.

<details>
<summary>Manuell installation från GitHub</summary>

Hämta `citygross-<version>.zip` under **Assets** i [senaste utgåvan](https://github.com/ironyh/ha-citygross/releases/latest). Packa upp den i Home Assistants konfigurationsmapp. Kontrollera att filen `custom_components/citygross/manifest.json` ligger där och starta om Home Assistant. Uppdatera manuellt om du använder den här metoden.

</details>

<!-- ha-marketplace:exclude-end -->

## Kom igång

1. [Lägg till City Gross](https://my.home-assistant.io/redirect/config_flow_start/?domain=citygross) eller öppna **Inställningar → Enheter och tjänster → Lägg till integration → City Gross**. Välj din butik. Upprepa för fler butiker.
2. Öppna **Att-göra-listor**. Varje butik får en egen lista där du kan lägga till, döpa om, flytta, bocka av och ta bort varor. Har du redan en lista i Home Assistant kan du gå direkt till nästa steg.
3. Ladda om sidan efter att du lagt till den första butiken eller uppdaterat integrationen. Öppna en redigerbar kontrollpanel och välj **Redigera kontrollpanel → Lägg till kort → Efter kort**. Sök efter **City Gross**, välj butik och inköpslista och spara. Du behöver ingen separat kortinstallation.
4. Välj **Med erbjudande** för att bara se träffarna. Tryck på en vara för att läsa villkor, jämförpris och andra förslag. **Öppna listan** går till rätt lista i HA där du kan redigera och bocka av.
5. Som administratör kan du välja **Personliga rabatter** på kortet via HTTPS eller localhost. I samma flik får du listan förvald för nästa jämförelse. Kontrollera valet och tryck på **Jämför med öppna varor** när du har en rabatt att jämföra. Du kan byta lista först. Förvalet styr aldrig vart varor kopieras.

**Om du tar bort en butik raderas också butikens lokala lista.** Gör en säkerhetskopia först. Andra HA-listor berörs inte. En vanlig omladdning behåller listan.

![Två pizzadegar kostar 29,90 kr med PRIO och 34 kr utan. Kortet visar också priser för tre smörpaket, fem flaskor och 400 gram frukt.](docs/inkopslista.png)

*Exempel från Home Assistant med påhittad lista och webbpriser den 31 december 2026.*

Kortet jämför listan när det visas, när HA rapporterar en ändring av listans tillstånd och senast efter en timme. Tryck på **Uppdatera** efter en namnändring som inte ändrade antalet varor. Om prissensorn blir otillgänglig finns länken till listan kvar. Jämförelsen återupptas när priserna är tillbaka. Varje användare behöver läsrättighet till den valda listan. Kortet visar öppna varunamn för den som kan se skärmen.

<details>
<summary>Konfigurera kortet i YAML</summary>

Välj först butik och lista i kortredigeraren och tryck på **Visa kodredigerare** för att se de två id-värdena. Ersätt exempelvärdena nedan.

```yaml
type: custom:citygross-shopping-card
config_entry_id: "01JD9WS2MA3EXAMPLE00000000"
list_entity: todo.inkopslista
```

</details>

**Kontrollera priset i butiken.** Nätpriser och reklamblad kan skilja sig åt. Öppna butikens reklamblad via sensorns attribut `leaflet` när du ska handla på plats. Exempel på ett webberbjudande är fem flaskor för ett gemensamt pris plus pant. En enda flaska ger då inte mängdrabatten.

**Vid kampanjbyte** kan det nya reklambladet finnas före webbpriserna. När sista priset har gått ut visar HA att erbjudandena är otillgängliga tills en ny hämtning lyckas. Noll betyder att webbflödet faktiskt gav en tom produktlista. Antalet rader säger inget om personliga rabatter eller om butikens alla priser hunnit publiceras.

## Importera en delad lista

1. Öppna **Inköpslistor** i City Gross-appen och välj en lista. Tryck på delningssymbolen uppe till höger. I Android kan du trycka på kopieringssymbolen bredvid förhandsvisningen. Inget SMS behöver skickas. Använd bara varurader, inga privata länkar eller kontouppgifter.
2. Som administratör öppnar du **Inställningar → Enheter och tjänster → City Gross → Konfigurera** för rätt butik. Klistra in texten. Avbockade varor hoppas över om du inte väljer att ta med dem.
3. Granska antalet nya och överhoppade rader. Bekräfta för att lägga till varorna. Om någon ändrar listan under tiden avbryts importen.

Prova med påhittad text. Första raden är valfri.

```text
City Gross lista
⬜ 1,5 kg Ängen, Äpple, grönt (0012)
⬜ 2 st , Te (grönt) (A3)
✅ 1 st , Tvål (A2)
```

Du får två öppna rader. Den första visas som **1,5 kg Äpple, grönt (Ängen)**. Högst 200 varor, 64 KiB text och 255 tecken per färdig varurad. En felaktig rad stoppar hela importen.

Delningen har provats med City Gross 7.6.35 på Android. Ändringar i appen hämtas inte automatiskt.

Importen gör en lokal kopia. Befintliga varor behåller sina avbockningar. Om texten har två likadana rader och listan redan har en läggs en till. Jämförelsen för import använder exakt visningstext, inklusive mängd och märke. Artikelnummer används bara vid tolkningen. En namnändring eller borttagning kan därför göra att samma vara läggs till igen vid nästa import. En redan avbockad vara kan du själv öppna igen i HA.

## Kontrollera rabatter och jämför utan att spara

Som administratör kan du öppna **City Gross → Jämför en egen rabatt** i sidomenyn via HTTPS eller localhost. Skriv ett kort varunamn, belopp i kronor eller procent och sista giltighetsdag. Välj **Visa rabatt**, välj sedan en HA-lista och tryck på **Jämför med öppna varor**. Jämförelsen använder varunamnet. En rabatt på 10 procent gör exempelvis inte ”Mjölk” till ”Mjölk 10 %”.

Ange aldrig meddelanden, länkar eller koder. Rabatten stannar i webbläsaren. **Stäng och rensa** tar bort resultatet. Vyn rensas även efter tio minuter, när den döljs eller när ett nytt dygn börjar i Sverige. Kontrollera alltid originalets [kupongvillkor](https://www.citygross.se/kundservice/allmanna-villkor/allmanna-villkor-rabattkoder-kuponger). Rabatter på hela köpet, aktivering och inlösen hanteras hos City Gross.

Öppna **Inställningar → Enheter och tjänster → City Gross → Konfigurera** för butiken.

- **Visa rabattkuponger hos City Gross** öppnar [Mina sidor](https://www.citygross.se/mina-sidor/rabattkuponger). Logga in direkt hos City Gross. Inloggningen stannar i webbläsaren. En tom kupongsida säger inget om personliga varurabatter i appen.
- **Jämför bara öppna varor utan att importera** jämför den delade texten med hämtade webberbjudanden. Den visar första förslaget för högst tio matchande varor. Numret är varans plats i delningen, räknat från första varan och inklusive avbockade rader. Jämförelsen skriver inget till någon lista och fungerar även med den lokala inköpslistan avstängd.

PRIO-märkningen i prisförslagen gäller allmänna medlemspriser. HA har ingen direkt anslutning till ditt City Gross-konto.

## Åtgärder och priser

Du kan också köra **Jämför inköpslista** eller **Hämta webberbjudanden** i HA:s utvecklarverktyg under **Åtgärder**. Sensorn **Webberbjudanden** visar antalet prisrader. Attributet `member_offers` räknar allmänna PRIO-priser och `leaflet` länkar till reklambladet när det finns.

| Åtgärd | Indata | Svar |
| --- | --- | --- |
| `citygross.get_offers` | `config_entry_id` för butiken | `store`, `leaflet`, `offers` |
| `citygross.match_list` | `config_entry_id` och `list_entity` med ett `todo.*`-id | `store`, `leaflet`, `valid_until` och `matches` med `item` och upp till fem förslag i `offers` per öppen rad |

Båda åtgärderna kräver svar. I ett skript använder du `response_variable`. Butiksväljaren i HA fyller i rätt post-id. Det är ett internt HA-id, skilt från butikens nummer hos City Gross.

Varje erbjudande innehåller namn, märke, förpackning, pris med eventuell pantmarkering, villkor, medlemskrav, giltiga datum, produktlänk och bildlänk när de finns. `online_only` bygger på en uttrycklig märkning i vissa bildnamn. Ett falskt värde betyder att märkning saknas. Kontrollera alltid reklambladet. Priser med okända rabattvillkor kan utelämnas.

Sökningen jämför ord i namn, märke och förpackning. Den prioriterar rätt förpackning och kan använda varugruppen för att skilja exempelvis smör från chips med smörsmak. Skriver du ”Mjölk 3 %” måste 3 procent framgå i erbjudandets namn eller förpackningstext. ”Prinskorv” kan ge ”Julprinskorv” och ”Cola Zero” kan ge flera smaker. Kända webberbjudanden märkta enbart för nätet utelämnas från listförslagen. De finns kvar i `get_offers`.

Skriv gärna **3 st kaffe 500 g**. Om två paket kostar 89 kr tillsammans och ett paket kostar 50 kr ordinarie blir det **139 kr för tre**. Öppna raden för att se vilket erbjudande som används och hur mycket som ligger utanför erbjudandet. Vid enbart ett paket visas köpkravet. För en viktvara kan du skriva **400 g mangostan**. Kortet räknar då på 0,4 kg.

**Lägst för samma vara** jämför beräknade priser för samma produkt och mängd. Om PRIO är billigast och ett öppet erbjudande finns visas också priset utan PRIO. I exemplet ovan kostar två pizzadegar 4,10 kr mindre med PRIO. Rabatterna läggs aldrig ihop.

Känd pant ingår i radpriset och redovisas när du öppnar raden. Besparingen gäller per kampanjköp eller kilo och räknas utan pant. Om mängden är oklar, den angivna förpackningen inte stämmer eller ett nödvändigt pris saknas visas kampanjvillkoren utan beräknad summa. Flera rader kan dela samma köpgräns. Kortet summerar därför aldrig hela listan.

Varje förslag har ett `pricing`-objekt. `total` är kampanjpriset för `quantity` enheter av typen `unit`. `ordinary` avser en enhet och `saving` ett helt kampanjköp eller ett kilo i kronor. `limit` gäller per kvitto. `comparison`, `comparison_unit` och `deposit` ger jämförpris, jämförelseenhet och pant när uppgifterna finns. Okända belopp är `null`.

I `match_list` anger `fit.pack` hur storleken stämmer (`exact`, `different`, `unknown`). `fit.requested` är tolkat antal eller vikt i kg. `fit.quantity` anger om mängden räcker för minst ett kampanjköp (`enough`, `short`, `unknown`). `valid_until` är nästa prisutgång eller svenska midnatt, beroende på vad som inträffar först. Gör en ny jämförelse då.

Förslag som går att beräkna får också `row_cost`. Där är `total` priset i kronor för hela raden inklusive `deposit` i pant. `regular` är antal eller kilo till ordinarie pris. `best` kräver minst två jämförbara priser och ett ensamt lägsta pris. `public_total` finns när ett billigare PRIO-förslag kan jämföras med ett synligt erbjudande utan medlemskrav. Vid motstridiga prisuppgifter eller okänd pant sätts `pricing.uncertain` och `row_cost` utelämnas.

## Läsa en öppen vy i City Gross-appen (beta)

Den frivilliga administratörspanelen visar en ögonblicksbild av en öppen appvy. En riktig testlista och ändrade avbockningar har verifierats med City Gross 7.6.35 på Android 15. **Personliga rabattkort har bara provats med simulerade erbjudanden.** Panelen kan inte synka ditt konto, ändra listan i appen eller aktivera rabatter.

![Listprovet i Home Assistant med en öppen och en avbockad vara](docs/lista.png)

*Exempel från Home Assistant med påhittade varor.*

Du behöver en betrodd dator med Python 3.11 eller senare, Android SDK Platform Tools och en separat Android-emulator med Google Play. Kör en enda emulator. Använd [City Gross från Google Play](https://play.google.com/store/apps/details?id=se.radx.citygross). Läsaren väljer aldrig en fysisk telefon. Öppna HA på samma dator via HTTPS eller med en lokal adress som `http://127.0.0.1:8123`.

1. Logga själv in i appen. Välj **Inköpslistor** och öppna en lista så att varorna syns. För **Personliga rabatter** väljer du **Startsida** längst ned till vänster. Kontrollera butik, dra nedåt för att uppdatera och visa hela rabattkortet om det finns. Fliken **Erbjudanden** visar butikens kampanjer, däribland allmänna PRIO-priser. Appens butiksval är fristående från HA:s.
2. Öppna **Personliga rabatter** på kortet eller **City Gross** i sidomenyn. Välj **Hämta läsaren** och packa upp filen. Hämta den på nytt efter uppdatering. Äldre läsare kräver att du själv anger emulatorns namn.
3. Granska filerna. Välj **Kopiera kommando** och kör det i en terminal i den uppackade mappen. Kontrollera emulatorns namn och HA-adressen i terminalen. Skriv `ja` och tryck på Retur om båda stämmer. Ingen appvy läses vid start.
4. Ange läsarens tillfälliga kopplingskod i panelen och välj **Läs öppen vy**. Dela aldrig koden. Webbläsaren kan fråga om åtkomst till datorns lokala nätverk. Använd bara din egen betrodda HA-adress.
5. Välj ett av alternativen nedan. Om du byter vy, rullar eller ändrar något i appen behöver du läsa vyn på nytt. En okänd vy, ett saknat kort eller en avbruten läsning ger inget antal.
6. Välj **Koppla från** när du är klar. Om läsaren fortfarande körs avslutar du den med **Ctrl+C**. Koden slutar fungera efter högst tio minuter. Frånkoppling påverkar inte din inloggning i City Gross.

**Om läsaren inte hittar emulatorn** behöver bara en emulator köras och appen vara installerad från Google Play. Ange vid behov den absoluta sökvägen till Android SDK:s `adb` med `--adb`. Du kan ange namnet manuellt med `--avd NAMN` sist i kommandot. Ersätt då `NAMN` med rätt namn. Om du startar om emulatorn bör du starta om läsaren också.

### Jämför applistan med appens rabatter

1. Läs en öppen lista och välj **Jämför med appens rabatter**. Panelen behåller bara mängd, enhet och varunamn för synliga, entydigt öppna rader. Låt fliken vara synlig bredvid emulatorn.
2. Visa de personliga rabattkorten på appens startsida. Kontrollera själv att du har samma konto och butik som vid listläsningen. Panelen kan inte kontrollera det åt dig. Kryssa i rutan och välj **Läs rabatter och jämför**.
3. Läs förslagen under varje kort. Liknande ord garanterar inte att rabatten gäller. Kontrollera sort, mängd, datum och villkor i appen. En rabatt på hela köpet kan sakna varunamn.

Jämförelsen sker i fliken utan att något läggs till i HA. **Avbryt och rensa** eller **Rensa jämförelsen** tar bort uppgifterna. De försvinner också om den andra läsningen misslyckas, fliken döljs, kopplingen upphör eller ett nytt dygn börjar i Sverige. Gränsen är tre minuter från första läsningen. Börja då om med listan. Hämta den senaste läsaren efter uppdatering så att giltighetsdagen kontrolleras med svensk tid även på en dator i en annan tidszon.

![Havredryck och kaffe har liknande öppna varor i applistan. Äggen är redan avbockade.](docs/jamforelse.png)

*Exempel från Home Assistant med en simulerad lista och påhittade personliga rabatter.*

### Jämför rabattkort med en HA-lista

Läs rabattkorten direkt, välj en HA-lista och tryck på **Jämför med öppna varor**. Webbläsaren hämtar öppna rader från den valda listan och söker efter varunamn på korten.

### Kopiera valda varor till HA

Läs listan och välj **Kopiera öppna varor**. Välj målbutik i HA, markera varorna och tryck på **Granska urvalet**. Avbockade varor och varor med oklar eller motstridig status kan inte väljas.

**Förhandsgranska i Home Assistant** skickar de valda varornas namn, mängd och enhet till HA. Kontrollera hur många rader som är nya respektive redan finns. Först **Lägg till** sparar dem i butikens lokala HA-lista. Om listan ändrats sedan förhandsgranskningen behöver du göra om urvalet.

![Granskning av tre öppna testvaror före bekräftelse i HA](docs/forhandsgranskning.png)

*Förhandsgranskning i en separat HA-installation med simulerad appvy.*

### Om något saknas

**Om du ser introduktionen under Inköpslistor** kan den uppdaterade läsaren känna igen att appen visar hur du skapar en lista. Den skickar bara ett besked om vyn. Öppna en lista med varor och välj **Läs igen**. Har du redan din lista i HA behöver du inte skapa en till i appen. Visa personliga rabattkort på **Startsida**, välj **Läs igen** och jämför med HA-listan.

**Om samma namn visas två gånger efter avbockning** kan appen visa ett gammalt namn på en rad. Öppna listan på nytt i City Gross och välj **Läs igen**. Panelen visar båda raderna och varnar om en öppen vara också syns som avbockad eller med **Status okänd**. Dessa rader utelämnas vid jämförelse och kopiering.

**Om inga personliga kort syns** kan panelen känna igen en startsida där butiksinformationen följs av Veckans bästa. Den visar då att inga kort syntes i den öppna vyn. Den kan inte avgöra om kontot har rabatter eller om appen lyckades hämta alla uppgifter. En okänd vy ger ett separat läsfel.

Läsningen omfattar bara synliga rader. Långa listor och rabattkort kan vara ofullständiga. Behöver du hela listan eller avbockade rader kan du använda [importen av delad text](#importera-en-delad-lista). Om bekräftelsen avbryts under själva sparandet, kontrollera HA-listan innan du försöker igen.

## Integritet och driftsgränser

- HA-servern använder den publika [butikskatalogen](https://www.citygross.se/butiker/), [kampanjflödet](https://www.citygross.se/erbjudanden) och reklambladslänken. Förfrågningarna innehåller butiksvalet. City Gross kan se anslutningens IP-adress. Uppdateringen sker ungefär en gång i timmen. Webbplatsens format kan ändras.
- Listan hämtas via `todo.get_items` med anroparens behörigheter när du jämför. Komponenten skickar inga listtexter till City Gross. Din listleverantör kan ha egen molnsynk. Åtgärdssvar innehåller varunamn och kan sparas i HA:s automationsspår. Undvik att publicera sådana svar eller lägga privata träffar i sensorer.
- Den frivilliga läsaren bearbetar Androids beskrivning av den öppna vyn i datorns minne. Den kan innehålla känsliga uppgifter. Läs aldrig under inloggning. Webbläsaren får bara valda listfält eller rabattens rubrik, beskrivning och slutdatum. Vid förhandsgranskning av valda varor får HA-servern deras namn, mängd och enhet. Panelen skickar aldrig appens listtitel, rabatttext, kopplingskod eller din City Gross-inloggning till HA-servern. [Säkerhetsbedömning](DESIGN.md).
- Den lokala listan sparas i HA:s `.storage` och kan ingå i säkerhetskopior. Skydda åtkomsten till HA och dess säkerhetskopior. Själva delningstexten sparas inte i konfigurationsposten. HA visar antalet öppna rader i entitetens tillstånd.
- Om kampanjprodukterna saknar användbara priser under den första timmen efter svensk midnatt försöker HA igen efter 15 minuter. Vid andra hämtningsfel gäller en timme. Även med automatisk hämtning avstängd tar HA bort utgångna priser och gamla reklamblad ur sensorn lokalt. Den lokala listan kan fortfarande användas i redan konfigurerade butiker. Ett saknat reklamblad påverkar inte övriga erbjudanden.

## Hjälp och felrapporter

[Öppna ett ärende på GitHub](https://github.com/ironyh/ha-citygross/issues). Ange version av Home Assistant och integrationen, vad du gjorde och vad som hände. Använd påhittade varor. Utelämna personuppgifter, koder, privata länkar och skärmbilder från ditt konto.

## English

Unofficial Home Assistant integration for City Gross grocery stores in Sweden. Requires Home Assistant 2026.12 or later. No store account is required for public offers or local lists.

Choose one or more City Gross stores in Sweden. Each has an editable local to-do list. Use **Configure** to paste shared list text and confirm the number of additions. This copies items once. Removing the store deletes its local list. Run **Match shopping list** in Developer Tools → Actions to compare incomplete items from any accessible HA list with online offers including public PRIO prices. In-store prices may differ.

After adding your first store, reload the browser and search for **City Gross** in the dashboard card picker. Choose a store and a to-do list. Specify a quantity and pack size, such as **3 st kaffe 500 g**, for an estimated row total including deposits. Open the row to check purchase limits, full-price units and the difference between competing PRIO and public prices for that product. Savings are per qualifying purchase or kilogram, excluding deposits. Open the list in HA to edit items.

Administrators can open **Personal discounts** on the card over HTTPS or localhost. This suggests the card's list once in the same tab. Check or change it, then choose **Compare open items**. Copying items requires picking a separate destination. You can also use **City Gross → Compare your own discount** in the sidebar. Enter a product name, amount, unit and expiry date. Never paste codes or messages. This comparison stays in your browser and needs no emulator.

The optional app reader requires the official app on a dedicated Google Play emulator, Python 3.11+, Android SDK Platform Tools and a trusted HTTPS or loopback HA browser on the same computer. Sign in only in the app. Download the latest reader, extract the ZIP and run the command shown in the panel. Check the single running emulator and HA address in the terminal before typing `ja` to confirm. For manual selection, append `--avd NAME` with the correct emulator name. Enter the temporary pairing code in the panel to request a read.

Open a list under **Inköpslistor**, read it and choose **Compare with app discounts**. Keep the tab visible. Tap **Startsida** at the bottom left of the app to see personal cards. **Erbjudanden** shows store promotions. Check that the account and store are unchanged and choose **Read discounts and compare**. This local comparison expires within three minutes of the list read.

If you see the create-list prompt, open a list with items before reading again. To use a list you already have in HA, read the cards on **Startsida** and choose the HA list. You do not need to create a list in the app.

Copying items is separate. Preview sends selected names, amounts and units to HA. Confirm separately to save a copy to the selected store's local list. Disconnect after use. No account sync, changes to the app list or redemption are supported. Positive personal discount cards have only been tested with synthetic examples. See [verification limits](DESIGN.md).

<!-- ha-marketplace:exclude-start -->

## Utveckling

Om du provar flera lokala byggen med samma versionsnummer kan webbläsaren återanvända en äldre panel. Gör en hård omladdning med tömd cache innan du testar det nya bygget.

Använd Python 3.14.2 eller en nyare version i 3.14-serien och en isolerad miljö. Testet `ha_list.py` installerar ZIP-filen i en tillfällig Home Assistant-konfiguration med simulerade butiksdata. Webbläsartestet använder Node.js 24 och Chromium med påhittade svar.

```sh
python -m pip install -r requirements-test.txt
python -m pytest -q
ruff check .
ruff format --check .
mypy --ignore-missing-imports --follow-imports=silent custom_components/citygross
python scripts/package.py
python tests/ha_list.py dist/citygross-0.4.0.zip
npm install --no-save --ignore-scripts playwright-core@1.61.1
npx --no-install playwright-core install chromium
node --test tests/*.cjs
```

På Linux utan bildskärm kan du installera Chromium med systemberoenden via `npx --no-install playwright-core install --with-deps chromium` och köra `xvfb-run -a node --test tests/*.cjs`.

Kör `python tests/ha_smoke.py` separat för att prova hämtning av aktuella kampanjer från två butiker i en tillfällig HA-installation. Det kräver en aktiv kampanjperiod. Marketplace installerar från `custom_components/citygross` i källkoden.

<!-- ha-marketplace:exclude-end -->
