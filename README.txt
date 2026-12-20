LEVEL UP — v4
December 2026

UPDATE WITHOUT LOSING DATA
1. Open the original app. Settings > Backup > Export JSON.
2. Close the old app. Extract this ZIP into a new folder or replace the old
   app files after backing up. Keep the icons folder with the other files.
3. Open index.html. If your records do not appear, use Settings > Backup >
   Import JSON and select the exported backup. Confirm replacement.
   Browsers may isolate localStorage between file paths/origins.
4. If hosting, replace the site's files with the updated contents of this
   levelup folder. Refresh while online; the service worker cache is v4.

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

DAILY SAVINGS PLAN (V4)
The Home screen now says exactly how much to set aside for each savings goal
TODAY. It also shows how much is safe to spend after those suggested savings.
Set the next expected funding date to get a recommendation. Without a date,
the app still displays a one-day estimate but does not suggest a new transfer.

Default daily split: 40% toward iPhone, 10% toward emergency savings, remainder
available for discretionary spending. The phone portion is capped at the pace
needed for the deadline and remaining goal balance. Change these percentages
via Home > Adjust split or Settings > Daily savings split. You can add a
commuter kit or another existing goal. These defaults are illustrative.

Daily savings suggestions use actual unprotected cash only, after scheduled
essential obligations, unpaid tithes, reserve/buffer, and existing goal funds.
They account for money already saved today, including payday allocations.
The same daily-plan deposits are not suggested repeatedly. If there is a
shortfall, the app recommends no additional savings until funds are available.
A daily suggestion is not a transfer until you tap "Set aside ... now".
Transfers stay in Level Up's protected funds; no bank transfer is performed.
The iPhone deadline pace is also shown so you can see if today's affordable
amount covers the target.

UPDATE V4
Export JSON first. Upload all files in this folder to the EXISTING GitHub Pages
repo root and commit. Note the new versioned files core-v4.js, app-v4.js,
styles-v4.css; the updated index references these. Wait for Actions to finish.
After refresh you should see a tiny "v4" beside the Level Up wordmark. If still
showing the old page, refresh online again; older cached pages can take an
extra load. Do not clear site storage without a backup. Service worker v4
uses network-first HTML and versioned app assets. All current data remains
compatible with previous backups.

Validation: V3 regression tests, core daily savings math and simulated UI
interactions passed. Actual mobile appearance and PWA installation/offline
behavior have not been tested on a physical device.
