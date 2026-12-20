LEVEL UP — v2
December 2026

UPDATE WITHOUT LOSING DATA
1. Open the original app. Settings > Backup > Export JSON.
2. Close the old app. Extract this ZIP into a new folder or replace the old
   app files after backing up. Keep the icons folder with the other files.
3. Open index.html. If your records do not appear, use Settings > Backup >
   Import JSON and select the exported backup. Confirm replacement.
   Browsers may isolate localStorage between file paths/origins.
4. If hosting, replace the site's files with the updated contents of this
   levelup folder. Refresh while online; the service worker cache is v2.

TITHES
By default, 10% of every recorded income is now reserved automatically.
The reserve is excluded from available spending money and savings transfers.
Use Home > Tithes set aside > Pay to record what you actually gave.
The reserve is calculated from recorded eligible income less payments.
Existing Tithes expense entries count as already paid. The default change
also applies to previously recorded income. You may change the percentage
and eligible income categories under Settings > Budget.
Starting cash, savings withdrawals and forecasted income do not accrue tithes.
The app only tracks the reserve; it does not move money between bank accounts.

SCHEDULE
A new clean installation starts recurring events on Jan 4, 2027.
Imported or existing schedules, transactions, and date overrides are preserved.
Change the recurring start date in Settings > Budget.
Use Calendar > Plan / Actual to switch views. Tap any date to edit its plan.

INSTALL AS PWA
Host the contents of levelup on an HTTPS static host (e.g. GitHub Pages).
On Android Chrome use Install app / Add to Home Screen. On iOS Safari use
Share > Add to Home Screen. Open online at least once to cache files.
The app stores records on the current browser/origin; export backups regularly.

VALIDATION
Core financial assertions and simulated UI flows passed.
Real-device visual layout, install, and offline behavior have not been
verified in this environment.
