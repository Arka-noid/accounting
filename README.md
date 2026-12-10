# Accounting

**Open the app: [arka-noid.github.io/accounting](https://arka-noid.github.io/accounting/)** (password required)

A small, private accounting web app. Enter your invoices and expenses once, choose a **scenario** from the drop-down, and get the full breakdown: expenses, fees, social contributions, taxes, and what you keep, line by line, with the rule and the source behind each figure.

- No server, no build step, no dependencies: plain HTML, CSS and JavaScript.
- Your data stays in your browser (localStorage). Export it as JSON to back it up or move it.
- The app sits behind a password screen.

## Getting started

Open `index.html` in a browser, or serve the folder:

```bash
npm start
```

Sign in with the password, then:

1. **Invoices**: one line per invoice (client, month, amount excl. VAT, VAT rate).
2. **Expenses**: yearly amounts, marked *structural* (fixed costs of the activity) or *direct* (costs of a specific project), with the deductible share.
3. **Situation**: anything else that changes the result (other income, company year, local surcharge, children…).
4. **Scenario**: pick one from the drop-down to see its breakdown. Open **Compare all scenarios** to see them side by side.

## Scenarios

Each scenario is a template: a calculation model plus editable parameters (rates, brackets, thresholds).

| Scenario | Model | Situation |
|---|---|---|
| Smart (Belgium) | `be_smart` | Working as an employee through the Smart cooperative |
| Self-employed (Belgium) | `be_selfemployed` | Self-employed as a main activity: social contributions, income tax, real or flat-rate expenses |
| Company SRL (Belgium) | `be_company` | One-person company: director pay + dividends, corporate tax |
| Autónomo (Spain) | `es_autonomo` | Self-employed in Spain |
| Company SL (Spain) | `es_sl` | One-person company in Spain |
| Any country (generic) | `generic` | Social contribution %, tax brackets and allowances you set for any country |

From the scenario bar you can **duplicate** a scenario into your own variant, **edit** it, **reset** a built-in one to its defaults, or **delete** your own. Scenarios can be exported and imported as JSON.

The **Investing (ETF)** tab compares investing company profit personally or through the company.

## Password

The login screen checks the password against a salted PBKDF2 hash stored in `js/auth-config.js`; the password itself is never stored. To change it:

```bash
npm run set-password -- "your new password"
```

Then commit and push `js/auth-config.js`. Changing the password signs out every browser.

This is a gate for a static site: it hides the app from casual visitors, but the source files stay readable by anyone who can reach the repository or the site. Your invoices and expenses are not in the repository; they live only in your own browser.

## Tests

```bash
npm test
```

## Disclaimer

Estimates for planning, not tax or financial advice. Rates change every year: check them, and your own situation, with an accountant.
