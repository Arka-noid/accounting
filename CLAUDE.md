# CLAUDE.md

Project instructions for Claude Code. The shared guidance for all agents is in AGENTS.md:

@AGENTS.md

## Claude-specific notes

- Run `npm test` after any change to `js/engine.js`, `js/presets.js`, `js/store.js` or `js/account.js`.
- To check the UI:
  - Serve the folder (`python3 -m http.server` or `npm start`), create an account (or open one), and drive it with Playwright on desktop and a phone (`devices['iPhone 13']`), light and dark.
  - Check that no `input`, `select` or `textarea` overflows (`scrollWidth > clientWidth`, or `scrollHeight > clientHeight` for `textarea.auto`), and that the console shows no errors.
  - Options inside a `<select>` are never "visible" to Playwright: wait for them with `state: 'attached'`.
- Never print, log or commit an account code someone uses. In Playwright checks, create a throwaway account on the sign-in screen.
- Tax figures change every year: when you update a rate, update its source in `SOURCES` and the test that pins it.
