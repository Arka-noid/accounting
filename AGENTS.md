# AGENTS.md

Guidance for AI coding agents (and humans) working on this repository.

## What this is

A static, client-side personal accounting app: income, expenses, VAT, and **scenarios** made of line items that turn the books into "what you keep". It is served as plain files (GitHub Pages) behind a sign-in with a numeric **account code**: each code opens its own data and settings. All user data lives in the browser's localStorage, encrypted per account.

## Layout

| Path | Role |
|---|---|
| `index.html` | Sign-in screen (`#login`) and the app shell (`#app`, hidden until sign-in). `Account.gate()` loads the app scripts in order. |
| `js/account.js` | Accounts: a 4–8 digit code opens its own data. One PBKDF2-SHA256 run on the code gives the account id (`accounting-acct-<id>` in localStorage) and an AES-GCM key that encrypts the whole state. No server: accounts live in one browser. `gate()` hands the opened account to `app.js` as `window.ACCOUNT`, which deletes it. |
| `js/engine.js` | Pure calculation: the formula language (`compile`), `aggregate()` (year totals, categories, months, VAT quarters, projection), `estimate()` (books from your own yearly figures), `applyProfile()` (your inputs over a scenario) and `run()` (evaluates a scenario). No DOM. |
| `js/presets.js` | Ready-made scenarios as line items, `SOURCES` (citations), who fills in each value (`INPUTS`, `CHOICES`) and the wizard's questions per section (`SECTION_ASK`). |
| `js/calendar.js` | Tax calendar: due-date rules per country and status (`KINDS`), working-day shifts, per-year `OVERRIDES` when a government moves a deadline, amounts from a scenario, how to pay or file each deadline (`HOW`: official links, government sites only, and steps; steps alone where there is no online payment), `.ics` export. Pure. |
| `js/reminders.js` | Reminders of deadlines: the bell in the header (count, pop-up to open a deadline or mark it paid or filed) and browser notifications, sent by an open tab only (no server), once per deadline and stage (`S.calNotified`), without amounts. Uses `Calendar.reminders`, `stage`, `toNotify` (pure, tested) on the active scenario's deadlines. Settings in `S.settings.reminders` (`Store.reminderSettings`); deadlines marked done in `S.calDone`. |
| `sw.js` | Service worker, registered only when notifications are turned on: it brings the app forward when a notification is clicked (needed on Android). No caching, no push. |
| `js/vendor/fullcalendar.min.js` | FullCalendar 6 standard bundle (MIT, `fullcalendar.LICENSE.md`), vendored as a plain script: the Calendar page's month and year grid. Not edited; to update it, replace the file with `index.global.min.js` from the `fullcalendar` npm package. |
| `js/optimize.js` | The optimiser: `maximize()` (search over a scenario's levers and the mixed-use expenses: one lever at a time, then the widest lever held at several places, then two levers at a time), `plan()` (several years of a company: profit kept until the dividend rate drops), `minIncome()` (bisection on income), `marginal()`, `curve()`, `best()`, and `worth()` (cash plus weighted savings). Pure. |
| `js/store.js` | State shape, demo data, migration from the v1 state, `repair()` on load. Pure. |
| `js/ui.js` | Shared helpers: escaping, number formats, the dialog form, downloads, CSV. |
| `js/inputs.js` | Your inputs: grouping a scenario's input and choice values, a draft that commits on save, the dashboard's "Your inputs" pop-up (`Inputs.dialog`). Used by the dashboard, the Scenarios page and the wizard. |
| `js/app.js` | State loading and saving, the hash router, the scenario select, the breakdown table, the split bar. |
| `js/views/*.js` | One file per page: `dashboard`, `entries` (Income and Expenses), `vat`, `calendar`, `compare`, `optimize`, `scenarios`, `settings`, and `setup` (the setup wizard, route `#setup`, not in the nav). Each registers `Views.<page> = { render(root) }`. |
| `css/style.css` | All styles: one design system, light and dark via `light-dark()`. |
| `tests/*.test.js` | `node:test` suites. |

## The scenario model

- A scenario is `{ id, name, description, group, values: [{ key, label, value, unit }], lines: [...] }`. Ready-made ones also carry `preset` (their id) and `edited`.
- Every ready-made value has a `kind`, set by key in `js/presets.js` (tested):
  - `input`: a fact about you (household, other income, pension saving, living abroad, local surcharges). The account keeps it once in `S.profile.values`, and `Engine.applyProfile` lays it over every scenario that has that key. Use `App.effective(scn)` (or `App.result`) for every calculation, never the raw scenario.
  - `choice`: a figure of one scenario (director pay, contract salary, accountant, benefits package, special regimes), kept in the scenario.
  - `rule` (anything else): rates, caps, thresholds. Only rules show on the Scenarios page; inputs and choices are filled in from the dashboard's **Your inputs** pop-up and the setup wizard. Your own scenarios pick a kind per value. `Store.repair` copies `kind` onto edited presets.
- A value with `unit: 'yesno'` shows as a checkbox and holds 1 or 0. A **special regime** (expat regimes, start-up rates) is a yes/no value that also carries `requires` (the conditions, as sentences), `note` (what it changes), `sources`, and optionally `check` (a formula that must hold, e.g. a minimum pay) with `checkFail`. It also carries `years`, its legal duration (`Engine.overYears` turns it off after that). It is always off by default, and the dashboard and the Your inputs pop-up show it as a checkbox; ticking it opens a pop-up with the note, requirements and sources to confirm (`App.bindRegimes`, `App.regimeDialog`). Its lines use it with `if(...)` and `hideZero`.
- A value may carry `section`: the Scenarios page shows each section as a collapsible group (open when a value differs from the ready-made default). Sections follow the legal category: Benefits in kind, Pension and savings, Other income, Equity pay, Salary in a foreign currency, Household, Living or working abroad. Optional blocks (benefits in kind and the like) are values that default to 0 and `hideZero` lines, so a scenario's figures do not change until they are filled in. Taxable pay that is not part of the invoiced income (benefits in kind, other income, deductions) is summed in an `extra_taxable` info line (`benefits_taxable` + `other_taxable`), which the tax base adds. The builders are `beBenefit*`/`esBenefit*`/`itBenefit*` and `extraValues`/`extraLines` in `js/presets.js`.
- A line is `{ key, label, effect, bucket, calc, hideZero, display, note, sources }`:
  - `effect`: `add` | `subtract` | `subtotal` | `info`;
  - `bucket`: `income` | `expenses` | `social` | `tax` | `fees` | `retained` | `none`;
  - `calc.type`: `data` | `fixed` | `percent` | `scale` (`mode: progressive | band`) | `formula`.
- Any number in a `calc` may be a number or a formula string, bracket limits and rates included. Names: value keys, line keys, `total` (the running total before the line), `income`, `vat`, `expenses`, `expenses_deductible`, `expenses_nondeductible`, `months`.
- `run()` iterates the whole list until the values settle (at most 200 passes). Lines may refer to later lines.
- Each result line carries `rule`, the rate it applied (`percent`: `rate`; progressive `scale`: `average` and `marginal`), shown in the breakdown's Rule column. A tax that is one rate times an amount, or rates on slices of an amount, should be a `pct` or `scale` line rather than a `formula`, so its rate shows (tested for every preset's tax lines).
- The dashboard's basis is `S.basis`: `entries`, `projection` or `estimate` (your yearly figures in `S.settings.estimate`, through `Engine.estimate`). `App.books()` follows it.
- A new account starts empty with `S.setup = { done: false, step }`: the setup wizard opens until it is finished. A state without `setup` belongs to an existing user and counts as done. Steps with nothing to ask for the chosen scenario are skipped; optional sections come from the values' `section` and `Presets.SECTION_ASK`.
- Comparisons: `runAt(scenario, books, x)` runs at another income (or contract salary), `solveIncome()` finds the income for a target net by bisection, `overYears()` runs the first years with `company_year` moving on.
- A scenario may carry `optimize: { levers: [{ key, min, max, step }], constraints: [{ expr, label }] }`: the values the Optimise page may change (bounds can be formulas, e.g. `'income'`, `'ps_cap2'`) and conditions a result must meet (e.g. `company_profit >= 0`). A ticked regime's `check` is a condition too. Presets define them in `OPTIMIZE` in `js/presets.js`; `Store.repair` copies them onto edited presets.
- `optimize.plan` (only `be-srl` so far) describes a company over several years: `{ year, payout, kept, dividend, levy, turns }`, i.e. the keys of the company's year, the payout share and the kept-profit line, the dividend withholding and liquidation reserve levy as formulas, and `turns`, the years in which the rules change. Years between two turns are worked out once, so **a new rule that depends on the company's year must be added to `turns`**. Closing the company is always listed last, never as the advice.
- `S.settings.optimize.need` is the least cash a month a result must leave (`minCash` a year in `Optimize`).
- A subtract line may carry `worth: 'pension' | 'company' | 'perk'`: money that is not cash but is worth something to you (pension saving, profit kept in the company, a benefit you would buy anyway). `Optimize.worth()` adds it to `net` at the user's weights (default 80 / 70 / 100 %). An empty `worth` means the user said it is worth nothing; `Store.repair` only fills a missing one.
- Private expenses an employer or company pays for you are the values `private_paid` and `private_bik` (the taxable benefit, 0 = the cost), in the benefits block of employee and company presets. Company presets add the non-deductible part of expenses back to the taxable profit (`exp_disallowed`).
- Invariant, tested for every preset: `net + expenses + social + tax + fees + retained = income`. Money that only moves between the company and you (director pay) goes in bucket `none`, once subtracted and once added.

## Rules

- **No build step, no dependencies.** Plain ES2020+ JavaScript loaded with `<script>` tags. Do not add a bundler, framework or npm packages unless asked. The one vendored library (FullCalendar, in `js/vendor/`) is a file served with the site, not a CDN link.
- **Every dated deadline says how to pay or file it** (`HOW` in `js/calendar.js`, tested). Links go to government sites only; when a payment goes to a private body (a Belgian social insurance fund) or there is nothing online, leave steps instead.
- **Engine, presets, store and calendar stay pure** and run in Node (`module.exports`) and in the browser (globals `Engine`, `Presets`, `Store`, `Calendar`).
- **Money is in euros.** An entry in another currency keeps `currency`, `amountCur` and `fx` (euros per unit), and `amount` is always the euro figure; hourly invoices keep `hours` and `hourlyRate`. `Store.finishEntry` derives `amount`. Income carries `vatRule` (`Engine.VAT_RULES`).
- **Deadlines change every year.** When a government moves one, add it to `OVERRIDES` in `js/calendar.js` with its source, and pin it in `tests/calendar.test.js`.
- **No `eval`.** Formulas go through `Engine.compile`.
- **Presets must keep their tests passing.** When you change a rate, update its source in `SOURCES` and the test that pins it. Mark a source `k: 'official'` only for government or parliament sources; `provider` is the organisation's own documents (e.g. Smart's guide).
- **Bump the asset version on every change to `js/` or `css/`.** `index.html` loads each file with `?v=<version>`, so browsers never mix a new page with old cached files (GitHub Pages caches for 10 minutes). Change `version` in `package.json` and every `?v=` in `index.html` together; `tests/assets.test.js` checks it. A new script file must also be added to the list in `Auth.gate(...)`.
- **Nothing gets cut.** Inputs that can hold long text (formulas, labels) are growing `textarea.auto`. Editing entries happens in the dialog form (`UI.form`), not in table cells. Tables become cards on phones.
- **Escape user text** with `UI.esc()` before putting it in HTML.
- **Saved state is user data.** If you change its shape, migrate it in `Store.repair` or `Store.migrate`; never wipe it. The old `accounting-app-v1` key is read once and never deleted. The pre-accounts `accounting-app-v2` key is moved into the first account created (`Account.markAdopted`) and only removed when the user asks in Settings.
- **Never store or log an account code.** Only its last two digits (`S.accountHint`) are kept, inside the encrypted state.

## Adding a ready-made scenario

1. Write it in `js/presets.js` with the builders there (`add`, `sub`, `info`, `subtotal`, `data`, `fixed`, `pct`, `scale`, `fx`): a unique `id`, a `group` (the drop-down group), `values` and `lines`. Cite sources.
2. Add a test in `tests/engine.test.js`, ideally against a figure from an official simulator or the provider's own worked example.
3. Give its values a kind: add the keys of facts about you to `INPUTS` and of the scenario's own figures to `CHOICES` in `js/presets.js` (everything else is a rule).
4. Existing saved states pick it up automatically (`Store.repair`).

## Commands

```bash
npm test
```

```bash
npm start
```


## Security note

The account code only keeps other users of the same browser out: a 4–6 digit code can be guessed offline by someone who copies the browser's storage. The site's code is public if the repository is. Do not commit secrets or personal financial data.
