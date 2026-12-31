# How City Gross data reaches Home Assistant

A store works with public offers and a local list. An administrator can also import shared text, inspect a visible app screen or enter a product discount in the browser.

## Public prices

The store selector, online offers and leaflet links use public City Gross pages and services. The client ignores cookies, rejects redirects and limits response size, pagination and request time. The service can see the caller's IP address and the requested store. Requests do not include shopping lists or account credentials.

The sensor and both actions use the same price validity check. A local timer updates the sensor when prices expire or the Swedish date changes, including when polling is disabled. A current, explicitly empty catalog gives a count of zero. An expired catalog is unavailable. During the first hour after midnight in Sweden a response with products but no usable prices is retried after 15 minutes. Transport failures retain the normal hourly interval.

An offer marked PRIO is a public member price. The price feed does not establish a particular customer's eligibility. See the [official app description](https://www.citygross.se/om-city-gross/city-gross-app) for personal offers.

The client uses the ordinary price of the same product in the same unit. For a bundle it multiplies the ordinary price by the required count and subtracts the campaign total. It omits savings for missing, inconsistent or non-positive differences. Deposits stay separate. A comparison price per litre or kilogram is never substituted for a package price.

Matching considers words in the title, brand and subtitle. The product category can corroborate an existing one-word match and suppress incidental flavour names. It cannot create a hit on its own. Known web-only products remain available through `get_offers` and are excluded from list suggestions. The absence of that label cannot confirm an in-store price.

## Dashboard card

The versioned frontend module is shared across stores. Only a store entry ID and list entity ID are needed in dashboard configuration. The editor does not choose a private list on the user's behalf. To render a configured card, the browser calls `citygross.match_list` as the current user. The card requests no third-party images and follows no external links automatically. A visible dashboard can reveal item names to anyone looking at the screen.

Each match has a separate `fit` for the requested list row. The card shows savings when it knows the requested weight for a per-kilogram offer, or when the pack matches and the requested count covers a complete purchase. A remainder or receipt cap may leave some units outside the offer. Suggestions may overlap and are never added together. The quoted price is still conditional on membership and the store's terms.

An optional `row_cost` prices complete bundles plus any units above the receipt limit or outside a bundle. Those units require a known regular price. A per-kilogram offer scales to the requested weight. The estimate includes the deposit for every unit and rounds to the nearest öre after calculating the row. Unclear quantities, unconfirmed requested pack sizes, inconsistent prices and missing deposit amounts suppress the estimate. The shared store catalog stays unchanged.

Ranking compares totals only within a product and sales unit, preserving relevance across products. A strict minimum among comparable totals earns the lowest-price label only when the comparison is visible. A winning PRIO price can carry the best available public promotion total for the same row. The card shows that difference separately from savings against the ordinary unit price. Neither offer is stacked with another.

The card refreshes on list state changes, on demand and at the earlier of an hour or the server's `valid_until` boundary. Renaming a row may leave the list count unchanged and require manual refresh. The card drops old results on configuration, user or availability changes and ignores late replies. It stores no list results in browser storage.

## Lists and imports

Home Assistant stores each local list separately under `.storage`. Restarting or reloading a store preserves its list. Removing the store deletes it. A campaign outage leaves the list usable after initial configuration. Backups can include these lists.

The admin options flow checks pasted lines before showing counts. Pending additions stay in memory. The integration never opens shared links, sends SMS or saves pasted text in the config entry. A per-list lock serializes changes. Changes or reloads invalidate pending previews. Existing rows are counted by exact display name, pairing equal completion states first. A local check mark is never overwritten. Article numbers identify products and cannot distinguish two rows of the same product. The import discards them after parsing.

The comparison action checks read access to the selected list and passes the original caller context to `todo.get_items`. Matching happens inside Home Assistant. Third-party list providers may sync to their own cloud. Automations can retain responses containing item names in their traces. The public sensor contains no private list items.

## Personal discounts in the browser

An administrator can enter a single product name, amount, unit and end date without the reader. A comparison requests open items from HA for the chosen list. Only the product name is used for text matching, so a discount percentage cannot stand in for the product's fat content. The panel sends no coupon fields to HA, City Gross or the reader. The manual preview clears on close, page hide, a user or view change, Swedish midnight or ten minutes after preview. Input validation rejects common code and link formats but cannot recognize every code that looks like a product name. Never enter private codes.

In a secure context, the card's administrator shortcut can preselect the current HA list for a manual or reader-based comparison. A single-use, in-memory hint holds the list ID and HA user ID for up to 15 seconds of same-tab navigation. Nothing is placed in the URL, history state or browser storage. The panel checks the user and list availability again and keeps the pending choice for at most ten minutes. Hiding the tab, navigating away or losing access cancels a pending choice. The user can change the selection before explicitly requesting open items. This hint never selects an import destination.

## Optional app reader (beta)

Home Assistant serves an admin panel and an authenticated download containing [two Python source files](custom_components/citygross/reader). The panel is shared by the configured stores. The store selected inside the app is independent.

1. Sign in directly in the official app on a dedicated Android emulator. Never read a screen while entering credentials.
2. The panel offers a command containing only the HA origin as an argument. Automatic discovery requires an interactive terminal and a single eligible emulator with an adb transport ID. Confirm the displayed name and HA address. The reader rechecks the target before opening a port, verifies the same connection before each read and discards results if it changes during capture. Discovery reads no screen. An explicit `--avd` selects the named emulator at read time and remains available on older SDKs without transport IDs. Pair the browser using the temporary code. Only use a trusted Home Assistant address. A script running in that browser origin shares the panel's privileges.
3. On each manual read the helper checks for one emulator, the selected virtual device name, emulator properties, the Android package, Google Play as the recorded installer and the foreground window. When a transport ID is available, both foreground checks and the capture target that connection directly. A failed capture never retries on a reused emulator port. These checks assume a trusted desktop and SDK. They cannot authenticate the app's publisher or prove that a list belongs to a signed-in account.
4. The reader processes the foreground accessibility hierarchy in memory. That hierarchy may contain sensitive text. The response is limited to supported list fields or visible card titles, descriptions and dates. The separate redemption footer is excluded. After checking foreground focus again, the reader gets the Swedish calendar date from the same emulator. An invalid date or a failed check discards the read. No screenshot, raw hierarchy or application log is saved by the helper. Protect the terminal showing the temporary code.
5. To compare personal offers with an HA list, the browser requests open items from the selected list and compares them with the visible cards locally. The reader receives no HA rows. The HA server receives no pairing code, coupon fields or full app snapshot. The result is temporary and can be incomplete.
6. To copy items, the administrator chooses a destination and clearly open rows. A name with conflicting states is excluded. Reviewing this selection stays local. Starting the HA preview submits only the selected names, amounts and units in the existing free-text share format. An explicit second confirmation adds new items. This uses the same admin options flow, lock and revision checks as a paste. Cancellation attempts to discard only the current preview. Losing a connection while saving can leave the outcome unknown. Check the list before trying again.

An alternative comparison uses two explicit reads through the same local connection. After the administrator chooses to compare an app list, the panel keeps only the open item summaries in tab memory. It excludes names that also occur as completed or unknown, ignoring case, Unicode composition and repeated whitespace. Repeated open rows count separately. The user must check the account and store before requesting the second view. The reader cannot verify continuity across views. This comparison makes no HA list or preview request.

The second read must contain valid personal cards to produce a comparison. The panel drops the summaries after matching and shows up to five similar rows per card plus the remaining count. Cancellation, a failed second read, hiding the tab, leaving the panel or a change of HA user clears the comparison. Pending and displayed comparisons expire at the earliest of three minutes from starting the list read, Swedish midnight and the reader deadline. Late responses cannot restore a cleared comparison.

The create-list prompt in the app's shopping list overview is a distinct view. The reader requires the tab labels, heading, create button and a single introductory message in the scroll area. Its response is only `{"state":"list_overview"}`. The panel suggests a next step without claiming that the account has zero lists. This view cannot start an import or complete an app discount comparison.

The helper listens on IPv4 loopback for up to ten minutes. It requires an exact HTTPS or loopback browser origin and a random 192-bit bearer key in a header. It supports manual reads and disconnection. Each read has a total time limit, checks revocation before invoking Android and discards results on expiry or revocation. Leaving the view clears displayed data and attempts to revoke the session. A closed browser cannot guarantee delivery of that final request. If disconnection fails, stop the reader with Ctrl+C. The hard time limit still applies.

## Verification limits

| Capability | Evidence and limits |
| --- | --- |
| Local shopping lists and public offers | Tested in isolated Home Assistant Core with synthetic list data, simulated outages and live public stores. Online and in-store prices can differ. |
| Dashboard | Configured through the HA card picker and tested with multiple stores, bundle sizes, list navigation, check-off, refresh and restart. Browser tests include permission loss, stale replies and expiry. |
| Price comparison | Tested against public offers for the same product with and without PRIO, a capped multipack, a deposit and a weighed purchase. Estimates apply to one row. Other basket items may share the same receipt limit. |
| Dashboard to discounts | In isolated HA, both the local store list and the built-in Shopping List were preselected for explicit comparisons. The downloaded reader used generated Android responses. A change of emulator connection blocked a further read. |
| Import | Android share text from City Gross 7.6.35 included a catalog item and a checked free-text item. A repeated import kept the completion states without duplicates. Other app versions and iOS may use different formats. |
| Visible list | A test list in the official Android app showed two rows and a subsequent change of completion state. Reopening the list resolved a stale label in the app. A snapshot provides no stable row identifier or ongoing sync. |
| List overview | City Gross 7.6.35 on Android 15 showed the introduction and a create-list button. The reader recognized this state without returning any account text. The same app's home screen still returned the separate no-visible-offers state. |
| Copy selected rows | A simulated reader supplied synthetic rows to the installed panel in isolated HA. The real options flow added selected rows once, skipped a repeat and rejected a preview after another tab edited the list. |
| Personal discounts | The real app showed no visible personal card during verification. Positive card parsing and comparison used synthetic examples only. Neither an empty voucher page nor a missing card establishes that an account has zero discounts. |
| App list and personal cards | The installed HA panel and its downloaded Python reader compared generated list and card views over loopback. Browser tests cover duplicate rows, missing cards, conflicting status, late results, privilege loss, cancellation and Swedish midnight. A positive comparison on a real account remains unverified. |

There is no delegated account session, background list sync, change to an app list, purchase, activation or redemption in this integration. Keep credentials, private sharing links, pairing codes, full logs and account screenshots out of public issues.
