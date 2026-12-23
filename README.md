# Accounting

**Open the app: [arka-noid.github.io/accounting](https://arka-noid.github.io/accounting/)** (open it with your account code)

A simple personal accountant in the browser. Book your invoices and expenses, keep an eye on VAT and unpaid invoices, and see what you really keep under the way you work: Smart, self-employed, a company, or a scenario you build yourself.

- No server, no build step, no dependencies: plain HTML, CSS and JavaScript.
- Your data stays in your browser (localStorage), encrypted with your account code. Download a backup from Settings.
- Each **account code** (4 to 8 digits) opens its own data and settings, so several people or households can share a browser.

## Pages

| Page | What it does |
|---|---|
| **Dashboard** | The year at a glance: income, expenses, profit, unpaid invoices, a monthly chart, and, for the scenario you pick, what you keep, the taxes and contributions, how much to set aside from every invoice, and the VAT due this quarter. Switch between *entries so far*, a *projected full year* and *your estimate* of the year. **Your inputs** opens your own figures (household, other income, pay, benefits, special regimes) with a live preview. Compare every scenario on the same books. |
| **Income** | Your invoices: date, number, client, description, hours × rate per hour or an amount, in euros or another currency with its exchange rate, the VAT treatment (domestic, EU reverse charge, outside the EU, exempt) with the mention to print, paid or unpaid. Search, filter, export to CSV. All totals are in euros. |
| **Expenses** | Your costs: date, supplier, description, category, amount (any currency, converted to euros), VAT, and the deductible share. Totals by category. |
| **VAT** | Per quarter: VAT collected, VAT on expenses, balance to pay or refund, and the EU and non-EU sales to report. |
| **Calendar** | The year's tax, VAT and social contribution deadlines for the scenario's country and status (Belgium, Spain, Italy: self-employed, company, employee), with amounts estimated from the scenario and your books, sources, an `.ics` file for your calendar app, and two views: a month or year grid (FullCalendar) and the list of events. Click a deadline to see how to pay or file it: the official page where there is one, the steps otherwise, and mark it paid or filed. Reminders: the bell at the top lists what is due soon or late, browser notifications while the app is open (Settings → Reminders), and the `.ics` alarms follow the same lead times. |
| **Compare** | Every scenario on the same books: what you keep per year, per month and per hour worked; the income (or, for an employer of record, the gross salary) needed to keep a target per month; leave, sickness and pension cover; a chart of what you keep against income, to see where one status starts to beat another; and the first five years, as a company's early-year rates and special regimes end. |
| **Optimise** | The values of a scenario that leave you the most: director pay and dividends, pension saving, meal vouchers and other tax-free benefits, and mixed-use expenses (home office, car, phone…) run through your activity or company for their business share. Two goals: the most from a given invoice total, or the least to invoice (a year, per hour, per day) for what you want. Money set aside counts at the weight you give it. Also: what the next 1 000 € invoiced, spent or saved is worth, a chart of one value across its range, and every structure of a country ranked at its own best mix. You can set the least cash you need a month. For a Belgian company it also plans several years: when to keep profit in the company and when to pay it out, compared with paying everything out every year. |
| **Scenarios** | Ready-made scenarios and your own, built from line items: their rules and rates. Your own figures are in *Your inputs*. |
| **Settings** | Your name, number format, VAT registration, expense categories, backup and restore, CSV export, the setup wizard, your account (change the code, delete it). |
| **Setup wizard** | Opens for a new account, and from the dashboard or Settings at any time: your country, how you work (the scenario), an estimate of your year and VAT, the figures your scenario needs, your household, optional blocks (other income, pension, benefits, equity pay, living abroad) behind a yes/no question, and special regimes. Only the first three steps are needed; *Finish later* keeps your place. |

## Scenarios

A scenario is a list of **line items** worked through from top to bottom on a running total, plus **values** the lines use by name. Each value is filled in by:
- **you, for every scenario**: facts such as your children, other income or pension saving, kept once per account;
- **you, for this scenario**: its own figures, such as director pay, a contract salary or a company car;
- **the rules**: rates, caps and thresholds, edited on the Scenarios page.

The first two are filled in from *Your inputs* on the dashboard and in the setup wizard.

Each line:
- **adds** to the total, **subtracts** from it, shows a **subtotal**, or is **information only**;
- is calculated as:
  - **from your books**: income, VAT collected, or expenses, optionally only some categories;
  - **a fixed amount**: per year or per month;
  - **a percentage of an amount**: with an optional minimum or maximum base and a cap;
  - **a tax scale**: progressive brackets, with an optional tax-free allowance, other income taxed first, and a surcharge;
  - **a lookup table**: the value of the band an amount falls in;
  - **a formula**;
- has a **category** (expenses, social contributions, taxes, fees, kept in the company), which feeds the dashboard.

Every field that takes a number also takes a formula:
- `director_pay * 12`
- `max(profit, 0) * tax_rate / 100`
- `if(company_year >= 3, 18, 30)`

You can use:
- `+ - * /` and brackets;
- comparisons (`< <= > >= == !=`, which give 1 or 0);
- `min`, `max`, `round`, `abs`, `if`, `and`, `or`, `not`;
- the name of any value or line, even one further down. The scenario is recalculated until the figures settle, which handles circular rules such as contributions computed on income after those contributions.

Ready-made scenarios (2026 rules, each line cites its source):

| Scenario | Situation |
|---|---|
| Smart (Belgium) | Employee of the Smart cooperative. From Smart's own guide: 6.5 % contribution on revenue excl. VAT, reimbursed expenses, salary budget = gross salary × 1.55, employee contributions 13.07 %, Smart's withholding table, the 30 € cooperative share |
| Self-employed (Belgium) | Main activity: social contributions, income tax, real or flat-rate expenses |
| Company SRL (Belgium) | Director pay plus dividends, 20 % / 25 % corporate tax, minimum director pay, VVPRbis (18 % from the fourth year), PLCI, meal vouchers, home office, copyright income as an option |
| Autónomo (Spain) | RETA cuota by income band, simplified direct estimation, state and regional IRPF |
| Company SL (Spain) | Administrator salary plus dividends, micro-company corporate tax, savings scale |
| Partita IVA, flat-rate regime (Italy) | Regime forfettario: 78 % coefficient, INPS Gestione Separata 26.07 %, 15 % (or 5 %) substitute tax, 85 000 € limit |
| Partita IVA, ordinary regime (Italy) | Real expenses, INPS Gestione Separata, IRPEF 23 / 33 / 43 %, tax credit for the self-employed, regional and municipal surcharges |
| Company SRL (Italy) | Director fee plus dividends: IRES 24 %, IRAP 3.9 %, Gestione Separata for directors, 26 % on dividends |
| EOR employee, e.g. Rippling (Belgium, Spain, Italy) | A foreign company employs you through an employer of record. From the company's budget (your income entries, or a contract gross salary): the EOR fee, employer contributions, then local payroll. Optional special regimes: the Belgian inpatriate regime, Spain's Beckham law and Italy's regime for people moving to Italy |
| Any country (generic) | Social contributions as a percentage, a tax scale and an allowance |

Special tax regimes (expat regimes, the Italian 5 % start-up rate) are never applied by default. Each one is a checkbox in a *Special tax regimes* card on the dashboard and in *Your inputs*. Ticking it opens a pop-up with what it changes, its requirements and links to the official texts, where you confirm with *Apply*; the ⓘ button opens the same pop-up at any time. If a condition the app can check is not met (Belgium's 70 000 € minimum pay), the card says so and the regime is not applied.

Edit any of them: a ready-made scenario shows *(edited)* and can be reset. **Duplicate** makes your own copy, **New scenario** starts from a blank one or a copy, and scenarios can be exported and imported as JSON.

## Running it locally

```bash
npm start
```

Or open `index.html` in a browser.

## Accounts

The sign-in screen asks for an account code of 4 to 8 digits. A code that has no account yet offers to create one (or press *New account* for a random code). Each account has its own invoices, expenses, scenarios and settings.

- There is no server: an account lives in the browser where it was created. To move it, download a backup in Settings and restore it in an account on the other device.
- The data is encrypted with a key derived from the code (PBKDF2-SHA256, AES-GCM). Only the code opens it, and **a lost code cannot be recovered**.
- A short code keeps other people using the same browser out; someone who copies the browser's storage could guess a 4-digit code within an hour. Prefer 6 digits or more.
- Data saved before accounts existed moves into the first account you create. The unencrypted copy stays until you remove it in Settings.

## Tests

```bash
npm test
```

The tests cover the formula language, the engine, the bookkeeping totals, data migration and the password hash. The ready-made scenarios are checked against reference figures, and the Smart scenario against the worked example in Smart's guide (1 000 € invoiced: 65 € contribution, 935 € budget, 603 € gross, 468 € net).

## Disclaimer

Estimates for planning, not tax or financial advice. Rates change every year: check them, and your own situation, with an accountant.
