# How City Gross data reaches Home Assistant

The integration has three separate data paths. A store works with just its public offers and a local list. An administrator can also import shared text or inspect a visible app screen.

## Public prices

The store selector, online offers and leaflet links use public City Gross pages and services. The client ignores cookies, rejects redirects and limits response size, pagination and request time. The service can see the caller's IP address and the requested store. Requests do not include shopping lists or account credentials.

The sensor and both actions use the same price validity check. A local timer updates the sensor when prices expire or the Swedish date changes, including when polling is disabled. A current, explicitly empty catalog gives a count of zero. An expired catalog is unavailable. During the first hour after midnight in Sweden a response with products but no usable prices is retried after 15 minutes. Transport failures retain the normal hourly interval.

An offer marked PRIO is a public member price. The price feed does not establish a particular customer's eligibility. See the [official app description](https://www.citygross.se/om-city-gross/city-gross-app) for personal offers.

## Lists and imports

Home Assistant stores each local list separately under `.storage`. Restarting or reloading a store preserves its list. Removing the store deletes it. A campaign outage leaves the list usable after initial configuration. Backups can include these lists.

The admin options flow checks pasted lines before showing counts. Pending additions stay in memory. The integration never opens shared links, sends SMS or saves pasted text in the config entry. A per-list lock serializes changes. Changes or reloads invalidate pending previews. Existing rows are counted by exact display name, pairing equal completion states first. A local check mark is never overwritten. Article numbers identify products and cannot distinguish two rows of the same product. The import discards them after parsing.

The comparison action checks read access to the selected list and passes the original caller context to `todo.get_items`. Matching happens inside Home Assistant. Third-party list providers may sync to their own cloud. Automations can retain responses containing item names in their traces. The public sensor contains no private list items.

## Optional app reader (beta)

Home Assistant serves an admin panel and an authenticated download containing [two Python source files](custom_components/citygross/reader). The panel is shared by the configured stores. The store selected inside the app is independent.

1. Sign in directly in the official app on a dedicated Android emulator. Never read a screen while entering credentials.
2. Start the reader on a trusted desktop and pair the browser using the temporary code. Only use a trusted Home Assistant address. A script running in that browser origin shares the panel's privileges.
3. On each manual read the helper checks for one emulator, the selected virtual device name, emulator properties, the Android package, Google Play as the recorded installer and the foreground window. These checks assume a trusted desktop and SDK. They cannot authenticate the app's publisher or prove that a list belongs to a signed-in account.
4. The reader processes the foreground accessibility hierarchy in memory. That hierarchy may contain sensitive text. The response is limited to supported list fields or visible card titles, descriptions and dates. The separate redemption footer is excluded. No screenshot, raw hierarchy or application log is saved by the helper. Protect the terminal showing the temporary code.
5. The browser requests open items for a selected HA list only when you compare offers. It compares those items with the visible cards locally. The reader receives no HA rows. The HA server receives no pairing code or app snapshot. The result is temporary and can be incomplete.

The helper listens on IPv4 loopback for up to ten minutes. It requires an exact HTTPS or loopback browser origin and a random 192-bit bearer key in a header. It supports manual reads and disconnection. Each read has a total time limit, checks revocation before invoking Android and discards results on expiry or revocation. Leaving the view clears displayed data and attempts to revoke the session. A closed browser cannot guarantee delivery of that final request. If disconnection fails, stop the reader with Ctrl+C. The hard time limit still applies.

## Verification limits

| Capability | Evidence and limits |
| --- | --- |
| Local shopping lists and public offers | Tested in isolated Home Assistant Core with synthetic list data, simulated outages and live public stores. Online and in-store prices can differ. |
| Import | Android share text from City Gross 7.6.35 included a catalog item and a checked free-text item. A repeated import kept the completion states without duplicates. Other app versions and iOS may use different formats. |
| Visible list | A test list in the official Android app showed two rows and a subsequent change of completion state. Reopening the list resolved a stale label in the app. A snapshot provides no stable row identifier or ongoing sync. |
| Personal discounts | The real app showed no visible personal card during verification. Positive card parsing and comparison used synthetic examples only. Neither an empty voucher page nor a missing card establishes that an account has zero discounts. |

There is no delegated account session, background list sync, change to an app list, purchase, activation or redemption in this integration. Keep credentials, private sharing links, pairing codes, full logs and account screenshots out of public issues.
