# AGENTS.md

Guidance for AI coding agents (and humans) working on this repository.

## What this is

A static, client-side accounting app. The user enters invoices and expenses once, selects a scenario (template) in a drop-down, and sees a line-by-line breakdown of what they keep. It is served as plain files (GitHub Pages) behind a client-side password gate.

## Layout

| Path | Role |
|---|---|
| `index.html` | Login screen (`#login`) and the app shell (`#app`, hidden until sign-in). Loads `auth-config.js` and `auth.js`; `Auth.gate()` then loads the app scripts. |
| `js/auth.js` | Password gate (UMD: works in the browser and in Node). PBKDF2-SHA256 via Web Crypto. |
| `js/auth-config.js` | Generated salt + hash. Never edit by hand, never put a plain password in the repo. |
| `scripts/set-password.js` | `npm run set-password -- "…"` regenerates `auth-config.js`. |
| `js/templates.js` | Built-in scenarios: `SOURCES` (citations), `SCHEMAS` (editor fields per model), `DEFAULTS` (templates). |
| `js/engine.js` | Pure calculation. One function per model in `MODELS`; also `aggregate()` and `investProjection()`. No DOM. |
| `js/app.js` | UI: inputs tabs, scenario drop-down, summary, breakdown, editor, comparison, import/export. State in localStorage under `accounting-app-v1`. |
| `css/style.css` | All styles. Light/dark through `light-dark()`. |
| `tests/*.test.js` | `node:test` suites for the engine and the auth hash. |

## Rules

- **No build step, no dependencies.** Plain ES2020+ JavaScript, loaded with `<script>` tags. Do not add a bundler, framework or npm packages without being asked.
- **Engine stays pure.** `engine.js` and `templates.js` must run in Node (`module.exports`) and in the browser (globals `Engine`, `Templates`). No DOM or storage access there.
- **Every model returns** `{ net, buckets: { soc, tax, fees, exp, retained }, lines, notes }`, and `net + soc + tax + fees + exp + retained` must equal what was invoiced (a test checks it for every built-in template).
- **Rates are percentages** (`20.5` means 20.5 %). Brackets are `[[upperLimit | null, ratePct], …]`, `null` = no upper limit.
- **Cite sources.** A calculation line with a legal basis gets `basis` text and `src` keys pointing into `SOURCES`; mark `o: true` only for government or parliament sources.
- **Bump the asset version on every change to `js/` or `css/`.** `index.html` loads each file with `?v=<version>` so browsers never mix a new page with old cached files (GitHub Pages caches for 10 minutes). Change `version` in `package.json` and every `?v=` in `index.html` together; `tests/assets.test.js` checks it.
- **Escape user text** with `esc()` before putting it in HTML.
- **Saved state is user data.** If you change the shape of the state in `app.js`, migrate old states on load; do not wipe them. New built-in templates are added to saved states automatically.

## Adding a scenario

1. If the logic is new, add a model function in `js/engine.js` and register it in `MODELS`.
2. Add its editable fields to `SCHEMAS` in `js/templates.js`.
3. Add a template to `DEFAULTS` with a unique `id`, a `country` code (`BE`, `ES`, … — it sets the drop-down group; add the name to `COUNTRIES` in `app.js` for a new country), `model`, `description` and `params`.
4. Add a test in `tests/engine.test.js`, ideally checked against a figure from an official simulator.

## Commands

```bash
npm test
```

```bash
npm start
```

```bash
npm run set-password -- "new password"
```

## Security note

The password gate only hides the UI of a static site; the code is public if the repository or site is. Do not commit secrets or personal financial data. User data lives in the browser's localStorage only.
