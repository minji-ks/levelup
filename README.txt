LEVEL UP — v3
December 2026

UPDATE WITHOUT LOSING DATA
1. Open the original app. Settings > Backup > Export JSON.
2. Close the old app. Extract this ZIP into a new folder or replace the old
   app files after backing up. Keep the icons folder with the other files.
3. Open index.html. If your records do not appear, use Settings > Backup >
   Import JSON and select the exported backup. Confirm replacement.
   Browsers may isolate localStorage between file paths/origins.
4. If hosting, replace the site's files with the updated contents of this
   levelup folder. Refresh while online; the service worker cache is v3.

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

PAYDAY ALLOCATOR (V3)
After recording an income, review the Payday Allocator sheet. You can also use
Home > Allocate income to revisit a recorded income you have not yet allocated.
- Tithes are reserved on income as in V2; the allocator never reserves them again.
- Enter La Galeria capital only when applicable. It's a protected goal transfer,
  not an expense; when actually used, withdraw from the goal and record the cost.
- Suggested percentages apply to money after tithes, one-time capital, and
  current essential reserves. Suggested amounts are rounded to whole pesos
  where practical. Income not transferred is not necessarily safe to spend.
- Gift preset: roughly 55.56% iPhone, 11.11% emergency, 33.33% commuter kit.
  Work preset: 33.33% iPhone, 11.11% emergency, remainder stays unallocated.
  Allowance preset: no goal transfers by default. All percentages are editable.
- The preview is optional. Confirm creates internal savings transfers, not
  additional income. Undo a confirmed allocation using the immediate toast.
- Set a funding date and record expenses accurately to protect upcoming needs.
- Set custom presets and mark the commuter kit complete under Settings >
  Payday allocation rules. The kit's contribution then redirects toward iPhone.
- Already allocated income cannot be allocated twice. If previously allocated
  manually, skip it. To change income with linked transfers, delete those
  transfers first. Existing goals are reused by known ID/name when available.
- Use the optional additional goal field to save toward any other existing goal.

UPDATE: Level Up V3 uses the same localStorage key and JSON format. Backup first.
Replace the files on the existing GitHub Pages repository and commit; do not
unpublish. Wait for Actions to finish, then refresh while online. The service
worker cache is now v3; after an older cached version, close/reopen and refresh
again. Don't clear site storage without first exporting records.

V3 validation: core calculations and simulated UI flows passed, including
capital deduction, essential reserves, goal transfers, undo, duplicate
prevention, and older backup migration. Real-phone visual/PWA install testing
has not been performed.
